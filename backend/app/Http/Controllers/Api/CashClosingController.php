<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\DailyCashClosing;
use App\Services\CashSummaryService;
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
            ->whereDate('closing_date', $date)
            ->with(['openedBy:id,name', 'closedBy:id,name', 'branch:id,name'])
            ->first();

        $openingCash = $closing ? (float) $closing->opening_cash : 0.0;
        if (!$closing) {
            $prev = DailyCashClosing::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereDate('closing_date', '<', $date)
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
                ->whereDate('closing_date', $date)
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
}
