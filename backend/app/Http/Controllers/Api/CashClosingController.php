<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\DailyCashClosing;
use App\Models\Expense;
use App\Models\Payment;
use App\Models\PosOrder;
use App\Models\VisitorPass;
use App\Services\CashSummaryService;
use App\Services\FinanceService;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CashClosingController extends Controller
{
    public function __construct(
        protected CashSummaryService $cashSummary
    ) {}

    /**
     * Get or calculate today's cash register status for the active branch.
     */
    public function current(Request $request)
    {
        $gymId = CurrentGym::require();
        $branchId = (int) ($request->query('branch_id') ?: CurrentBranch::id());
        if (!$branchId) {
            return response()->json(['message' => 'Branch context required.'], 422);
        }

        Branch::where('gym_id', $gymId)->findOrFail($branchId);

        $date = $request->query('date', now()->toDateString());

        $closing = DailyCashClosing::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('closing_date', $date)
            ->with(['openedBy:id,name', 'closedBy:id,name', 'branch:id,name'])
            ->first();

        $openingCash = $closing ? (float) $closing->opening_cash : 0.0;
        if (!$closing) {
            $prev = DailyCashClosing::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereOnDate('closing_date', '<', $date)
                ->orderByDesc('closing_date')
                ->first();
            $openingCash = $prev ? (float) $prev->actual_cash_in_hand : 0.0;
        }

        $breakdown = $this->cashSummary->forDay($branchId, $date);

        return response()->json([
            'closing' => $closing,
            'summary' => $this->buildSummaryPayload($branchId, $date, $openingCash, $breakdown),
        ]);
    }

    /**
     * Submit / Close (or owner-authorized Re-Close) the Daily Cash Register.
     */
    public function close(Request $request)
    {
        $validated = $request->validate([
            'branch_id' => ['nullable', 'exists:branches,id'],
            'closing_date' => ['nullable', 'date'],
            'opening_cash' => ['required', 'numeric', 'min:0'],
            'actual_cash_in_hand' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
            'reopen_reason' => ['nullable', 'string', 'max:255'],
            'denominations' => ['nullable', 'array'],
            'denominations.*' => ['nullable', 'integer', 'min:0'],
        ]);

        $gymId = CurrentGym::require();
        $branchId = (int) ($validated['branch_id'] ?? CurrentBranch::id());
        if (!$branchId) {
            return response()->json(['message' => 'Branch context required.'], 422);
        }

        Branch::where('gym_id', $gymId)->findOrFail($branchId);

        $date = $validated['closing_date'] ?? now()->toDateString();
        $user = $request->user();
        $userId = $user->id;

        return DB::transaction(function () use ($validated, $gymId, $branchId, $date, $user, $userId) {
            $existing = DailyCashClosing::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereOnDate('closing_date', $date)
                ->lockForUpdate()
                ->first();

            $isReclose = $existing !== null && $existing->status === 'closed';
            $reopenReason = trim((string) ($validated['reopen_reason'] ?? ''));

            if ($isReclose) {
                if (!in_array($user->role, ['gym_owner', 'super_admin'], true)) {
                    return response()->json([
                        'code' => 'forbidden',
                        'message' => 'Only the gym owner can re-close an already closed day.',
                    ], 403);
                }

                if ($reopenReason === '') {
                    throw ValidationException::withMessages([
                        'reopen_reason' => ['Reopen reason is required when re-closing an already closed register.'],
                    ]);
                }
            }

            $breakdown = $this->cashSummary->forDay($branchId, $date);
            if (!empty($validated['denominations']) && is_array($validated['denominations'])) {
                $breakdown['denominations'] = $validated['denominations'];
            }
            $openingCash = round((float) $validated['opening_cash'], 2);
            $actualCash = round((float) $validated['actual_cash_in_hand'], 2);
            $cashCollected = $breakdown['in']['by_method']['cash'];
            $cashOutflow = $breakdown['out']['by_method']['cash'];
            $expectedCash = round($openingCash + $cashCollected - $cashOutflow, 2);
            $discrepancy = round($actualCash - $expectedCash, 2);

            $previousValues = $isReclose ? [
                'opening_cash' => (float) $existing->opening_cash,
                'cash_collected' => (float) $existing->cash_collected,
                'cash_expenses' => (float) $existing->cash_expenses,
                'expected_cash_in_hand' => (float) $existing->expected_cash_in_hand,
                'actual_cash_in_hand' => (float) $existing->actual_cash_in_hand,
                'cash_discrepancy' => (float) $existing->cash_discrepancy,
                'notes' => $existing->notes,
                'closed_by_user_id' => $existing->closed_by_user_id,
                'closed_at' => $existing->closed_at?->toIso8601String(),
                'breakdown' => $existing->breakdown,
            ] : null;

            $attributes = [
                'opened_by_user_id' => $existing?->opened_by_user_id ?? $userId,
                'closed_by_user_id' => $userId,
                'opening_cash' => $openingCash,
                'cash_collected' => $cashCollected,
                'cash_expenses' => $cashOutflow,
                'expected_cash_in_hand' => $expectedCash,
                'actual_cash_in_hand' => $actualCash,
                'cash_discrepancy' => $discrepancy,
                'total_upi_collected' => $breakdown['in']['by_method']['upi'],
                'total_card_collected' => $breakdown['in']['by_method']['card'],
                'total_bank_transfer_collected' => $breakdown['in']['by_method']['bank_transfer'],
                'breakdown' => $breakdown,
                'status' => 'closed',
                'notes' => $isReclose
                    ? trim((!empty($validated['notes']) ? $validated['notes'] . ' | ' : '') . "Reopened: {$reopenReason}")
                    : ($validated['notes'] ?? null),
                'closed_at' => now(),
            ];

            if ($existing) {
                $existing->update($attributes);
                $closing = $existing->fresh();
            } else {
                $closing = DailyCashClosing::create(array_merge([
                    'gym_id' => $gymId,
                    'branch_id' => $branchId,
                    'closing_date' => $date,
                ], $attributes));
            }

            if ($isReclose) {
                AuditLog::record('cash_register.reclosed', [
                    'closing_id' => $closing->id,
                    'closing_date' => $date,
                    'reopen_reason' => $reopenReason,
                    'previous_values' => $previousValues,
                    'new_values' => [
                        'opening_cash' => $openingCash,
                        'expected_cash_in_hand' => $expectedCash,
                        'actual_cash_in_hand' => $actualCash,
                        'cash_discrepancy' => $discrepancy,
                    ],
                ], $branchId);
            } else {
                AuditLog::record('cash_register.closed', [
                    'closing_id' => $closing->id,
                    'closing_date' => $date,
                    'actual_cash' => $actualCash,
                    'discrepancy' => $discrepancy,
                ], $branchId);
            }

            return response()->json([
                'message' => $isReclose
                    ? 'Daily cash register successfully re-closed.'
                    : 'Daily cash register successfully closed.',
                'closing' => $closing->load(['openedBy', 'closedBy', 'branch']),
                'summary' => $this->buildSummaryPayload($branchId, $date, $openingCash, $breakdown),
            ]);
        });
    }

    /**
     * History of past cash closings.
     */
    public function history(Request $request)
    {
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();

        $query = DailyCashClosing::with(['openedBy:id,name', 'closedBy:id,name', 'branch:id,name']);
        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        $closings = $query->orderByDesc('closing_date')->paginate(15);

        return response()->json($closings);
    }

    private function buildSummaryPayload(int $branchId, string $date, float $openingCash, array $breakdown): array
    {
        $cashCollected = $breakdown['in']['by_method']['cash'];
        $cashOutflow = $breakdown['out']['by_method']['cash'];
        $expectedCash = round($openingCash + $cashCollected - $cashOutflow, 2);

        return [
            'branch_id' => $branchId,
            'closing_date' => $date,
            'opening_cash' => round($openingCash, 2),
            'cash_collected' => $cashCollected,
            'cash_expenses' => $cashOutflow,
            'expected_cash_in_hand' => $expectedCash,
            'total_upi_collected' => $breakdown['in']['by_method']['upi'],
            'total_card_collected' => $breakdown['in']['by_method']['card'],
            'total_bank_transfer_collected' => $breakdown['in']['by_method']['bank_transfer'],
            'total_collections' => $breakdown['in']['total'],
            'breakdown' => $breakdown,
            'by_collector' => $breakdown['by_collector'],
        ];
    }

    /**
     * Single-request payload for Money Home (/payments).
     */
    public function moneyToday(Request $request)
    {
        $gymId = CurrentGym::require();
        $branchId = (int) ($request->query('branch_id') ?: CurrentBranch::id());
        if (!$branchId) {
            $branchId = (int) Branch::where('gym_id', $gymId)->orderByDesc('is_primary')->value('id');
        } else {
            Branch::where('gym_id', $gymId)->findOrFail($branchId);
        }

        $today = $request->query('date', now('Asia/Kolkata')->toDateString());
        $summary = $this->cashSummary->forDay($branchId, $today);

        $cashIn = (float) ($summary['in']['by_method']['cash'] ?? 0);
        $cashOut = (float) ($summary['out']['by_method']['cash'] ?? 0);
        $inDrawer = round($cashIn - $cashOut, 2);

        $closedToday = DailyCashClosing::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('closing_date', $today)
            ->where('status', 'closed')
            ->exists();

        $dues = app(FinanceService::class)->gymDues($branchId);
        $udharPeople = (int) DB::table('invoices')
            ->where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereNull('deleted_at')
            ->where('status', '!=', 'cancelled')
            ->where('balance_due', '>', 0)
            ->distinct()
            ->count('member_id');

        $draftsCount = Expense::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->where('is_draft', true)
            ->count();

        // Today's money stream (payments, refunds, visitor passes, pos, expenses)
        $entries = [];

        $paymentRows = Payment::with('member:id,first_name,last_name,member_code')
            ->where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('payment_date', $today)
            ->where('status', 'completed')
            ->orderByDesc('id')
            ->get();

        foreach ($paymentRows as $p) {
            $isMinus = $p->type === 'refund';
            $entries[] = [
                'id' => "pay-{$p->id}",
                'kind' => $isMinus ? 'refund' : 'payment',
                'record_id' => $p->id,
                'title' => $p->member ? $p->member->full_name : ($p->receipt_number ?: 'Member Fee'),
                'subtitle' => $p->receipt_number ?: 'Payment',
                'method' => $p->payment_method,
                'amount' => $isMinus ? -abs((float) $p->amount) : (float) $p->amount,
                'is_minus' => $isMinus,
                'time' => $p->created_at?->toIso8601String(),
                'can_void' => !$isMinus && $p->created_at && $p->created_at->diffInMinutes(now()) <= 10,
                'collected_by_user_id' => $p->collected_by_user_id,
                'member_id' => $p->member_id,
                'receipt_number' => $p->receipt_number,
            ];
        }

        $expenseRows = Expense::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->where('is_draft', false)
            ->whereOnDate('expense_date', $today)
            ->orderByDesc('id')
            ->get();

        foreach ($expenseRows as $e) {
            $entries[] = [
                'id' => "exp-{$e->id}",
                'kind' => 'expense',
                'record_id' => $e->id,
                'title' => $e->title,
                'subtitle' => $e->category,
                'method' => $e->payment_mode,
                'amount' => -abs((float) $e->amount),
                'is_minus' => true,
                'time' => $e->created_at?->toIso8601String(),
            ];
        }

        $posRows = PosOrder::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('order_date', $today)
            ->where('status', '!=', 'cancelled')
            ->where('paid_amount', '>', 0)
            ->orderByDesc('id')
            ->get();

        foreach ($posRows as $o) {
            $entries[] = [
                'id' => "pos-{$o->id}",
                'kind' => 'pos',
                'record_id' => $o->id,
                'title' => $o->invoice_number ?: "POS #{$o->id}",
                'subtitle' => 'Shop sale',
                'method' => $o->payment_method,
                'amount' => (float) $o->paid_amount,
                'is_minus' => false,
                'time' => $o->created_at?->toIso8601String(),
            ];
        }

        $passRows = VisitorPass::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->where('payment_status', 'paid')
            ->where(function ($q) use ($today) {
                $q->whereOnDate('check_in_at', $today)
                    ->orWhere(fn ($q2) => $q2->whereNull('check_in_at')->whereOnDate('valid_on', $today));
            })
            ->orderByDesc('id')
            ->get();

        foreach ($passRows as $vp) {
            $entries[] = [
                'id' => "pass-{$vp->id}",
                'kind' => 'visitor_pass',
                'record_id' => $vp->id,
                'title' => $vp->visitor_name ?: 'Visitor pass',
                'subtitle' => 'Day pass',
                'method' => $vp->payment_method,
                'amount' => (float) $vp->total_amount,
                'is_minus' => false,
                'time' => $vp->created_at?->toIso8601String(),
            ];
        }

        usort($entries, fn ($a, $b) => strcmp((string) ($b['time'] ?? ''), (string) ($a['time'] ?? '')));

        return response()->json([
            'date' => $today,
            'branch_id' => $branchId,
            'in' => (float) $summary['in']['total'],
            'out' => (float) $summary['out']['total'],
            'in_drawer' => $inDrawer,
            'by_method' => [
                'cash' => $cashIn,
                'upi' => (float) ($summary['in']['by_method']['upi'] ?? 0),
                'card' => (float) ($summary['in']['by_method']['card'] ?? 0),
                'bank' => (float) ($summary['in']['by_method']['bank_transfer'] ?? 0),
            ],
            'by_collector' => $summary['by_collector'],
            'udhar' => [
                'amount' => (float) $dues['total'],
                'people_count' => $udharPeople,
            ],
            'is_closed_today' => $closedToday,
            'draft_expenses_count' => $draftsCount,
            'entries' => array_slice($entries, 0, 50),
        ]);
    }
}
