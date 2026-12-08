<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberLedger;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\User;
use App\Services\FinanceService;
use App\Services\MembershipSaleService;
use App\Services\NumberSequence;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    public function index(Request $request)
    {
        $query = Payment::with([
            'member:id,first_name,last_name,member_code,phone',
            'branch:id,name,code',
            'collector:id,name',
            'membership.plan:id,name',
        ]);

        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        if ($request->filled('from')) {
            $query->whereOnDate('payment_date', '>=', $request->input('from'));
        }

        if ($request->filled('to')) {
            $query->whereOnDate('payment_date', '<=', $request->input('to'));
        }

        if ($request->filled('payment_method')) {
            $query->where('payment_method', $request->input('payment_method'));
        }

        if ($request->filled('type')) {
            $query->where('type', $request->input('type'));
        }

        if ($request->filled('member_id')) {
            $query->where('member_id', $request->input('member_id'));
        }

        $payments = $query->latest('payment_date')->latest('id')->paginate($request->input('per_page', 20));

        $totalCollected = (clone $query)->where('status', 'completed')->where('type', 'payment')->sum('amount');
        $totalRefunded = (clone $query)->where('status', 'completed')->where('type', 'refund')->sum('amount');

        return response()->json([
            'payments' => $payments,
            'summary' => [
                'total_amount' => (float) $totalCollected,
                'total_refunded' => (float) $totalRefunded,
                'net_amount' => (float) ($totalCollected - $totalRefunded),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'amount' => ['required', 'numeric', 'min:0'],
            'payment_method' => ['required', 'in:cash,upi,card,bank_transfer,cheque'],
            'payment_date' => ['nullable', 'date'],
            'reference_id' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string'],
            'branch_id' => ['nullable', 'exists:branches,id'],
            'client_uuid' => ['nullable', 'uuid'],
            // Optional membership renewal/assignment
            'membership_plan_id' => ['nullable', 'exists:membership_plans,id'],
            'member_membership_id' => ['nullable', 'exists:member_memberships,id'],
            'invoice_id' => ['nullable', 'exists:invoices,id'],
            'discount_type' => ['nullable', 'in:fixed,percentage,none'],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'discount_amount' => ['nullable', 'numeric', 'min:0'],
            'discount_reason' => ['nullable', 'string', 'max:255'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'force' => ['nullable', 'boolean'],
        ]);

        $gymId = CurrentGym::require();
        $member = Member::findOrFail($validated['member_id']);
        $branchId = $validated['branch_id'] ?? CurrentBranch::id() ?? $member->primary_branch_id;
        $invoiceId = $validated['invoice_id'] ?? null;

        // 1. Direct invoice payment via authoritative FinanceService
        if ($invoiceId) {
            if ((float) $validated['amount'] <= 0.005) {
                return response()->json(['message' => 'Payment amount must be greater than zero.'], 422);
            }

            $financeResult = app(FinanceService::class)->collectInstallment(
                invoiceId: (int) $invoiceId,
                amount: (float) $validated['amount'],
                paymentMethod: $validated['payment_method'],
                paymentDate: $validated['payment_date'] ?? null,
                referenceId: $validated['reference_id'] ?? null,
                notes: $validated['notes'] ?? null,
                user: $request->user(),
                clientUuid: $validated['client_uuid'] ?? null
            );

            $status = !empty($financeResult['idempotent']) ? 200 : 201;

            return response()->json(array_merge(
                $financeResult['payment']->toArray(),
                ['invoice' => $financeResult['invoice']]
            ), $status);
        }

        // 2. Plan sale / renewal routed strictly through MembershipSaleService
        if (!empty($validated['membership_plan_id'])) {
            $plan = MembershipPlan::findOrFail($validated['membership_plan_id']);
            $discountType = $validated['discount_type'] ?? (!empty($validated['discount_amount']) ? 'fixed' : 'none');
            $discountVal = isset($validated['discount_value'])
                ? (float) $validated['discount_value']
                : (float) ($validated['discount_amount'] ?? 0);

            $sale = app(MembershipSaleService::class)->sell([
                'member' => $member,
                'plan' => $plan,
                'actor' => $request->user(),
                'branch_id' => $branchId,
                'start_date' => $validated['start_date'] ?? null,
                'paid_amount' => (float) $validated['amount'],
                'payment_method' => $validated['payment_method'],
                'payment_date' => $validated['payment_date'] ?? null,
                'reference_id' => $validated['reference_id'] ?? null,
                'discount_type' => $discountType,
                'discount_value' => $discountVal,
                'discount_reason' => $validated['discount_reason'] ?? null,
                'due_date' => $validated['due_date'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'client_uuid' => $validated['client_uuid'] ?? null,
                'source' => 'payment_page',
                'force' => $request->boolean('force'),
            ]);

            $payload = $sale->payment
                ? $sale->payment->load(['member', 'branch', 'membership.plan'])->toArray()
                : [];
            $payload['invoice'] = $sale->invoice;
            $payload['membership'] = $sale->membership;

            return response()->json($payload, $sale->idempotent ? 200 : 201);
        }

        // 3. Plain dues collection: idempotent check first, then allocate across open invoices (oldest due first)
        if (!empty($validated['client_uuid'])) {
            $existing = Payment::where('gym_id', $gymId)
                ->where('client_uuid', $validated['client_uuid'])
                ->first();
            if ($existing) {
                return response()->json($existing->load(['member', 'branch', 'membership.plan', 'invoice']), 200);
            }
        }

        $amount = round((float) $validated['amount'], 2);
        if ($amount <= 0.005) {
            return response()->json(['message' => 'Payment amount must be greater than zero.'], 422);
        }

        return DB::transaction(function () use ($validated, $request, $gymId, $member, $branchId, $amount) {
            $membershipId = $validated['member_membership_id'] ?? null;

            $openInvoices = Invoice::where('gym_id', $gymId)
                ->where('member_id', $member->id)
                ->where('status', '!=', 'cancelled')
                ->where('balance_due', '>', 0.005)
                ->orderBy('due_date')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($membershipId) {
                $targetFirst = $openInvoices->where('member_membership_id', (int) $membershipId);
                $others = $openInvoices->where('member_membership_id', '!=', (int) $membershipId);
                $openInvoices = $targetFirst->concat($others);
            }

            $totalOpen = round((float) $openInvoices->sum('balance_due'), 2);
            if ($openInvoices->isEmpty() || $amount > $totalOpen + 0.005) {
                return response()->json([
                    'message' => 'No dues to collect. Choose a plan to renew.',
                ], 422);
            }

            // One sequential receipt and Payment row spanning all allocated open invoices
            $receiptNumber = NumberSequence::next($gymId, 'receipt');
            $payDate = $validated['payment_date'] ?? now()->toDateString();
            $primaryInvoice = $openInvoices->first();

            $payment = Payment::create([
                'gym_id' => $gymId,
                'branch_id' => $branchId,
                'member_id' => $member->id,
                'member_membership_id' => $primaryInvoice?->member_membership_id ?? $membershipId,
                'invoice_id' => $primaryInvoice?->id,
                'receipt_number' => $receiptNumber,
                'type' => 'payment',
                'client_uuid' => $validated['client_uuid'] ?? null,
                'amount' => $amount,
                'discount_amount' => 0,
                'balance_after_payment' => round(max(0.0, $totalOpen - $amount), 2),
                'payment_method' => $validated['payment_method'],
                'payment_date' => $payDate,
                'reference_id' => $validated['reference_id'] ?? null,
                'status' => 'completed',
                'notes' => $validated['notes'] ?? null,
                'collected_by_user_id' => $request->user()->id,
            ]);

            $remaining = $amount;
            foreach ($openInvoices as $inv) {
                if ($remaining <= 0.005) {
                    break;
                }

                $invDue = round((float) $inv->balance_due, 2);
                $alloc = round(min($remaining, $invDue), 2);
                if ($alloc <= 0.005) {
                    continue;
                }

                PaymentAllocation::create([
                    'gym_id' => $gymId,
                    'payment_id' => $payment->id,
                    'invoice_id' => $inv->id,
                    'amount' => $alloc,
                    'allocated_at' => now(),
                    'allocated_by_user_id' => $request->user()->id,
                ]);

                $inv->syncFromAllocations();

                if ($inv->member_membership_id) {
                    $mm = MemberMembership::where('gym_id', $gymId)
                        ->where('id', $inv->member_membership_id)
                        ->lockForUpdate()
                        ->first();
                    if ($mm) {
                        $mm->price_paid = round((float) $mm->price_paid + $alloc, 2);
                        $mm->balance_due = round(max(0.0, (float) $mm->balance_due - $alloc), 2);
                        $mm->save();
                    }
                }

                $remaining = round($remaining - $alloc, 2);
            }

            MemberLedger::create([
                'gym_id' => $gymId,
                'branch_id' => $branchId,
                'member_id' => $member->id,
                'type' => 'payment',
                'reference_type' => 'payment',
                'reference_id' => $payment->id,
                'description' => "Payment #{$receiptNumber} via " . strtoupper($validated['payment_method']),
                'debit' => 0,
                'credit' => $amount,
                'running_balance' => round(max(0.0, (float) $member->outstanding_balance - $amount), 2),
                'transaction_date' => $payDate,
                'created_by_user_id' => $request->user()->id,
            ]);

            $member->recalculateBalances();

            AuditLog::record('payment.collected', [
                'payment_id' => $payment->id,
                'amount' => $payment->amount,
                'receipt' => $receiptNumber,
                'member_id' => $member->id,
            ], $branchId);

            return response()->json(array_merge(
                $payment->fresh(['member', 'branch', 'membership.plan', 'invoice'])->toArray(),
                ['invoice' => $payment->invoice]
            ), 201);
        });
    }

    public function refund(Request $request, int $id)
    {
        $originalPayment = Payment::with('member')->findOrFail($id);

        if ($originalPayment->type === 'refund') {
            return response()->json(['message' => 'Cannot refund a refund record.'], 422);
        }

        $validated = $request->validate([
            'refund_amount' => ['required', 'numeric', 'min:1'],
            'payment_method' => ['nullable', 'in:cash,upi,card,bank_transfer,cheque'],
            'notes' => ['required', 'string', 'max:255'],
        ]);

        return DB::transaction(function () use ($originalPayment, $validated, $request) {
            /** @var Payment $lockedOriginal */
            $lockedOriginal = Payment::with('member')->where('id', $originalPayment->id)->lockForUpdate()->firstOrFail();
            $refundAmount = round((float) $validated['refund_amount'], 2);
            $remainingRefundable = $this->remainingRefundable($lockedOriginal);

            if ($refundAmount > $remainingRefundable + 0.005) {
                return response()->json([
                    'message' => 'Refund amount exceeds remaining refundable amount (₹' . number_format($remainingRefundable, 2, '.', '') . ').',
                ], 422);
            }

            $refundPayment = $this->createReversal(
                lockedOriginal: $lockedOriginal,
                amount: $refundAmount,
                method: $validated['payment_method'] ?? $lockedOriginal->payment_method,
                notes: "Refund against receipt #{$lockedOriginal->receipt_number}: {$validated['notes']}",
                actor: $request->user(),
                auditEvent: 'payment.refunded',
                ledgerLabel: 'Refund'
            );

            return response()->json([
                'message' => 'Refund processed successfully.',
                'refund' => $refundPayment->load('member'),
            ], 201);
        });
    }

    /**
     * Void a recent entry (collector within 10 minutes) or any payment for refund managers.
     */
    public function void(Request $request, int $id)
    {
        $user = $request->user();
        $originalPayment = Payment::with('member')->findOrFail($id);

        $canRefund = $user->hasPermission('payments.refund');
        $isCollectorWithin10Min = (int) $originalPayment->collected_by_user_id === (int) $user->id
            && $originalPayment->created_at !== null
            && $originalPayment->created_at->gte(now()->subMinutes(10));

        if (!$canRefund && !$isCollectorWithin10Min) {
            return response()->json([
                'message' => 'Only the collector within 10 minutes or refund managers can void this payment.',
            ], 403);
        }

        if ($originalPayment->type === 'refund') {
            return response()->json(['message' => 'Cannot void a refund record.'], 422);
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ]);

        return DB::transaction(function () use ($originalPayment, $validated, $user) {
            /** @var Payment $lockedOriginal */
            $lockedOriginal = Payment::with('member')->where('id', $originalPayment->id)->lockForUpdate()->firstOrFail();
            $remainingRefundable = $this->remainingRefundable($lockedOriginal);

            if ($remainingRefundable <= 0.005) {
                return response()->json(['message' => 'Payment has already been reversed.'], 422);
            }

            $voidPayment = $this->createReversal(
                lockedOriginal: $lockedOriginal,
                amount: $remainingRefundable,
                method: $lockedOriginal->payment_method,
                notes: "Voided receipt #{$lockedOriginal->receipt_number}: {$validated['reason']}",
                actor: $user,
                auditEvent: 'payment.voided',
                ledgerLabel: 'Void'
            );

            return response()->json([
                'message' => 'Payment voided successfully.',
                'refund' => $voidPayment->load('member'),
            ], 201);
        });
    }

    protected function remainingRefundable(Payment $lockedOriginal): float
    {
        $alreadyRefunded = (float) Payment::where('gym_id', $lockedOriginal->gym_id)
            ->where('refund_payment_id', $lockedOriginal->id)
            ->where('type', 'refund')
            ->where('status', 'completed')
            ->sum('amount');

        return round(max(0.0, (float) $lockedOriginal->amount - $alreadyRefunded), 2);
    }

    protected function createReversal(
        Payment $lockedOriginal,
        float $amount,
        string $method,
        string $notes,
        User $actor,
        string $auditEvent,
        string $ledgerLabel
    ): Payment {
        $receiptNumber = NumberSequence::next($lockedOriginal->gym_id, 'refund');

        $reversal = Payment::create([
            'gym_id' => $lockedOriginal->gym_id,
            'branch_id' => $lockedOriginal->branch_id,
            'member_id' => $lockedOriginal->member_id,
            'member_membership_id' => $lockedOriginal->member_membership_id,
            'refund_payment_id' => $lockedOriginal->id,
            'receipt_number' => $receiptNumber,
            'type' => 'refund',
            'amount' => $amount,
            'payment_method' => $method,
            'payment_date' => now()->toDateString(),
            'status' => 'completed',
            'notes' => $notes,
            'collected_by_user_id' => $actor->id,
        ]);

        MemberLedger::create([
            'gym_id' => $lockedOriginal->gym_id,
            'branch_id' => $lockedOriginal->branch_id,
            'member_id' => $lockedOriginal->member_id,
            'type' => 'refund',
            'reference_type' => 'payment',
            'reference_id' => $reversal->id,
            'description' => "{$ledgerLabel} #{$receiptNumber} against #{$lockedOriginal->receipt_number}",
            'debit' => $amount,
            'credit' => 0,
            'running_balance' => round((float) $lockedOriginal->member->outstanding_balance + $amount, 2),
            'transaction_date' => now()->toDateString(),
            'created_by_user_id' => $actor->id,
        ]);

        $lockedOriginal->member->recalculateBalances();

        AuditLog::record($auditEvent, [
            'original_payment_id' => $lockedOriginal->id,
            'refund_payment_id' => $reversal->id,
            'amount' => $amount,
            'receipt' => $receiptNumber,
        ], $lockedOriginal->branch_id);

        return $reversal;
    }

    public function show(int $id)
    {
        $payment = Payment::with([
            'member:id,first_name,last_name,member_code,phone,email,address',
            'branch',
            'collector:id,name',
            'membership.plan',
            'refunds',
        ])->findOrFail($id);

        return response()->json($payment);
    }
}
