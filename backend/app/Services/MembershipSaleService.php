<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\DiscountAudit;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberLedger;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\User;
use App\Support\CurrentBranch;
use ArrayAccess;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DuplicateSaleException extends \RuntimeException
{
    public function __construct(public readonly int $existingMembershipId)
    {
        parent::__construct('A similar membership was just sold. Confirm with force=true to continue.');
    }

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'code' => 'possible_duplicate',
            'existing_membership_id' => $this->existingMembershipId,
            'message' => $this->getMessage(),
        ], 409);
    }
}

class DuplicatePhoneException extends \RuntimeException
{
    public function __construct(public readonly Member $existingMember)
    {
        parent::__construct('Another member already uses this phone number.');
    }

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'code' => 'duplicate_phone',
            'message' => $this->getMessage(),
            'existing_member' => [
                'id' => $this->existingMember->id,
                'name' => $this->existingMember->full_name,
                'member_code' => $this->existingMember->member_code,
            ],
        ], 422);
    }
}

class SaleRequest
{
    public function __construct(
        public readonly Member $member,
        public readonly MembershipPlan $plan,
        public readonly User $actor,
        public readonly ?int $branchId = null,
        public readonly ?string $startDate = null,
        public readonly float $paidAmount = 0.0,
        public readonly string $paymentMethod = 'cash',
        public readonly ?string $paymentDate = null,
        public readonly ?string $referenceId = null,
        public readonly string $discountType = 'none',
        public readonly float $discountValue = 0.0,
        public readonly ?string $discountReason = null,
        public readonly ?string $dueDate = null,
        public readonly ?string $notes = null,
        public readonly ?string $clientUuid = null,
        public readonly string $source = 'renewal',
        public readonly bool $force = false,
        // Opening balance (register import): historic sale, custom fee/end date, already-paid amount not counted as today's collection
        public readonly bool $opening = false,
        public readonly ?string $endDate = null,
        public readonly ?float $openingFee = null,
    ) {
    }

    public static function fromArray(array $data): self
    {
        $discountType = $data['discount_type'] ?? (!empty($data['discount_amount']) ? 'fixed' : 'none');
        $discountValue = isset($data['discount_value'])
            ? (float) $data['discount_value']
            : (float) ($data['discount_amount'] ?? 0.0);

        return new self(
            member: $data['member'],
            plan: $data['plan'],
            actor: $data['actor'],
            branchId: isset($data['branch_id']) ? (int) $data['branch_id'] : null,
            startDate: $data['start_date'] ?? null,
            paidAmount: round((float) ($data['paid_amount'] ?? 0.0), 2),
            paymentMethod: (string) ($data['payment_method'] ?? 'cash'),
            paymentDate: $data['payment_date'] ?? null,
            referenceId: $data['reference_id'] ?? null,
            discountType: (string) $discountType,
            discountValue: $discountValue,
            discountReason: $data['discount_reason'] ?? null,
            dueDate: $data['due_date'] ?? null,
            notes: $data['notes'] ?? null,
            clientUuid: !empty($data['client_uuid']) ? trim((string) $data['client_uuid']) : null,
            source: (string) ($data['source'] ?? 'renewal'),
            force: (bool) ($data['force'] ?? false),
            opening: (bool) ($data['opening'] ?? false),
            endDate: $data['end_date'] ?? null,
            openingFee: isset($data['opening_fee']) ? round((float) $data['opening_fee'], 2) : null,
        );
    }
}

class SaleResult implements ArrayAccess
{
    public function __construct(
        public readonly MemberMembership $membership,
        public readonly ?Invoice $invoice,
        public readonly ?Payment $payment,
        public readonly Member $member,
        public readonly bool $idempotent = false,
    ) {
    }

    public function offsetExists(mixed $offset): bool
    {
        return in_array($offset, ['membership', 'invoice', 'payment', 'member', 'idempotent'], true);
    }

    public function offsetGet(mixed $offset): mixed
    {
        return match ($offset) {
            'membership' => $this->membership,
            'invoice' => $this->invoice,
            'payment' => $this->payment,
            'member' => $this->member,
            'idempotent' => $this->idempotent,
            default => null,
        };
    }

    public function offsetSet(mixed $offset, mixed $value): void
    {
        throw new \LogicException('SaleResult is immutable.');
    }

    public function offsetUnset(mixed $offset): void
    {
        throw new \LogicException('SaleResult is immutable.');
    }
}

class MembershipSaleService
{
    public function __construct(protected FinanceService $financeService)
    {
    }

    public function sell(SaleRequest|array $request): SaleResult
    {
        $r = $request instanceof SaleRequest ? $request : SaleRequest::fromArray($request);

        if ($r->paidAmount < -0.005) {
            throw ValidationException::withMessages([
                'paid_amount' => ['Payment amount cannot be negative.'],
            ]);
        }

        $gymId = (int) $r->member->gym_id;
        if ((int) $r->plan->gym_id !== $gymId) {
            throw ValidationException::withMessages([
                'membership_plan_id' => ['Plan does not belong to this gym.'],
            ]);
        }

        $branchId = $r->branchId ?: $r->member->primary_branch_id ?: CurrentBranch::id();
        if (!$branchId) {
            $branchId = Branch::where('gym_id', $gymId)->where('is_primary', true)->value('id')
                ?? Branch::where('gym_id', $gymId)->value('id');
        }
        Branch::where('gym_id', $gymId)->findOrFail($branchId);

        $clientUuid = ($r->clientUuid !== null && $r->clientUuid !== '') ? $r->clientUuid : null;

        return DB::transaction(function () use ($r, $gymId, $branchId, $clientUuid) {
            // 1. Idempotent replay on client_uuid (works even when paidAmount === 0)
            if ($clientUuid !== null) {
                $existingMembership = MemberMembership::where('gym_id', $gymId)
                    ->where('client_uuid', $clientUuid)
                    ->first();

                if ($existingMembership) {
                    return $this->buildReplayResult($existingMembership);
                }

                $existingPayment = Payment::where('gym_id', $gymId)
                    ->where('client_uuid', $clientUuid)
                    ->first();

                if ($existingPayment && $existingPayment->member_membership_id) {
                    $existingMembership = MemberMembership::where('gym_id', $gymId)
                        ->find($existingPayment->member_membership_id);

                    if ($existingMembership) {
                        return $this->buildReplayResult($existingMembership, $existingPayment);
                    }
                }
            }

            // 2. Always enforce role-based discount authorization
            $subtotal = round((float) ($r->opening && $r->openingFee !== null ? $r->openingFee : $r->plan->price), 2);
            $discountData = $this->financeService->validateDiscount(
                $r->actor,
                $subtotal,
                $r->discountType,
                $r->discountValue,
                $r->discountReason
            );
            $discountAmount = round((float) $discountData['discount_amount'], 2);
            $afterDiscount = round(max(0.0, $subtotal - $discountAmount), 2);

            // Apply GST only when explicitly enabled on gym settings (off by default)
            $gym = Gym::withoutGlobalScopes()->find($gymId);
            $gymSettings = $gym?->settings ?? [];
            $gstEnabled = (bool) ($gymSettings['gst_enabled'] ?? false);
            $configuredRate = $gymSettings['gst_rate'] ?? $gymSettings['tax_rate'] ?? null;
            $gstRate = ($gstEnabled && is_numeric($configuredRate) && (float) $configuredRate > 0)
                ? round((float) $configuredRate, 2)
                : 0.0;
            $gstInclusive = (bool) ($gymSettings['gst_inclusive'] ?? true);

            if (!$r->opening && $gstEnabled && $gstRate > 0.0001) {
                $gstSplit = GstCalculator::split($afterDiscount, $gstRate, $gstInclusive);
                $taxRate = $gstRate;
                $taxableAmount = $gstSplit['taxable'];
                $taxAmount = $gstSplit['tax'];
                $finalPrice = $gstSplit['total'];
            } else {
                $taxRate = 0.0;
                $taxableAmount = $afterDiscount;
                $taxAmount = 0.0;
                $finalPrice = $afterDiscount;
            }

            // 3. Enforce overpayment protection in integer paise / 0.005 tolerance
            $paidPaise = (int) round($r->paidAmount * 100);
            $feePaise = (int) round($finalPrice * 100);
            if ($paidPaise > $feePaise) {
                throw ValidationException::withMessages([
                    'paid_amount' => [
                        'Amount is more than the fee (₹' . number_format($finalPrice, 2, '.', '') . ').',
                    ],
                ]);
            }

            $paid = round(min($finalPrice, max(0.0, $r->paidAmount)), 2);
            $balanceDue = round(max(0.0, $finalPrice - $paid), 2);
            if ($balanceDue <= 0.005) {
                $balanceDue = 0.0;
            }

            // 4. Lock member row & check 120-second duplicate sale guard
            /** @var Member $member */
            $member = Member::where('gym_id', $gymId)
                ->where('id', $r->member->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (!$r->force && !$r->opening) {
                $recent = MemberMembership::where('gym_id', $gymId)
                    ->where('member_id', $member->id)
                    ->where('membership_plan_id', $r->plan->id)
                    ->where('status', '!=', 'cancelled')
                    ->where('created_at', '>=', now()->subSeconds(120))
                    ->latest('id')
                    ->first();

                if ($recent) {
                    throw new DuplicateSaleException($recent->id);
                }
            }

            // 5. Compute inclusive membership start and end dates
            if ($r->startDate) {
                $startDate = Carbon::parse($r->startDate)->startOfDay();
            } else {
                $today = now()->toDateString();
                $latestValidOrFuture = MemberMembership::where('gym_id', $gymId)
                    ->where('member_id', $member->id)
                    ->whereIn('status', ['active', 'frozen'])
                    ->whereOnDate('end_date', '>=', $today)
                    ->orderByDesc('end_date')
                    ->first();

                $startDate = $latestValidOrFuture
                    ? $latestValidOrFuture->end_date->copy()->addDay()->startOfDay()
                    : now()->startOfDay();
            }

            $endDate = ($r->opening && $r->endDate)
                ? Carbon::parse($r->endDate)->startOfDay()
                : MemberMembership::endDateFor($startDate, (int) $r->plan->duration_days);
            // Opening entries happened before the app: date them on the start day
            $bookDate = $r->opening ? $startDate->toDateString() : now()->toDateString();

            // 6. Create Membership
            $membership = MemberMembership::create([
                'gym_id' => $gymId,
                'branch_id' => $branchId,
                'member_id' => $member->id,
                'client_uuid' => $clientUuid,
                'membership_plan_id' => $r->plan->id,
                'assigned_trainer_id' => $member->assigned_trainer_id,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'status' => ($r->opening && $endDate->lt(now()->startOfDay())) ? 'expired' : 'active',
                'category' => $r->plan->category ?? 'monthly',
                'total_price' => $subtotal,
                'discount_amount' => $discountAmount,
                'final_price' => $finalPrice,
                'price_paid' => $paid,
                'balance_due' => $balanceDue,
                'total_pt_sessions' => $r->plan->pt_sessions_count ?? 0,
                'completed_pt_sessions' => 0,
                'notes' => $r->notes,
            ]);

            // 7. Create sequential GST-safe Invoice
            $invoiceNumber = NumberSequence::next($gymId, 'invoice');
            $resolvedDueDate = $r->dueDate
                ? Carbon::parse($r->dueDate)->toDateString()
                : ($r->opening ? $bookDate : now()->addDays(7)->toDateString());

            $invStatus = 'unpaid';
            if ($balanceDue <= 0.005) {
                $invStatus = 'paid';
            } elseif ($paid > 0.005) {
                $invStatus = 'partially_paid';
            }
            if ($balanceDue > 0.005 && Carbon::parse($resolvedDueDate)->isPast() && !Carbon::parse($resolvedDueDate)->isToday()) {
                $invStatus = 'overdue';
            }

            $invoice = Invoice::create([
                'gym_id' => $gymId,
                'branch_id' => $branchId,
                'member_id' => $member->id,
                'member_membership_id' => $membership->id,
                'invoice_number' => $invoiceNumber,
                'invoice_date' => $bookDate,
                'due_date' => $resolvedDueDate,
                'subtotal' => $subtotal,
                'discount_type' => $discountData['discount_type'],
                'discount_value' => $discountData['discount_value'],
                'discount_amount' => $discountAmount,
                'discount_reason' => $r->discountReason,
                'discount_approved_by_user_id' => $discountData['approved_by_user_id'] ?? null,
                'taxable_amount' => $taxableAmount,
                'tax_rate' => $taxRate,
                'tax_amount' => $taxAmount,
                'total_amount' => $finalPrice,
                'paid_amount' => $paid,
                'balance_due' => $balanceDue,
                'status' => $invStatus,
                'notes' => $r->notes,
                'created_by_user_id' => $r->actor->id,
            ]);

            if ($discountAmount > 0.005) {
                DiscountAudit::create([
                    'gym_id' => $gymId,
                    'user_id' => $r->actor->id,
                    'invoice_id' => $invoice->id,
                    'discount_type' => $discountData['discount_type'],
                    'discount_value' => $discountData['discount_value'],
                    'discount_amount' => $discountAmount,
                    'reason' => $r->discountReason,
                    'approved_by_user_id' => $discountData['approved_by_user_id'] ?? null,
                    'status' => $discountData['status'],
                ]);
            }

            // 8. Member Ledger Charge (Debit)
            $runningAfterDebit = round((float) $member->outstanding_balance + $finalPrice, 2);
            MemberLedger::create([
                'gym_id' => $gymId,
                'branch_id' => $branchId,
                'member_id' => $member->id,
                'type' => 'charge',
                'reference_type' => 'membership',
                'reference_id' => $membership->id,
                'description' => "Enrolment: {$r->plan->name} ({$r->plan->duration_days} Days) [Inv #{$invoiceNumber}]",
                'debit' => $finalPrice,
                'credit' => 0,
                'running_balance' => $runningAfterDebit,
                'transaction_date' => $bookDate,
                'created_by_user_id' => $r->actor->id,
            ]);

            // 9. Optional Payment + Allocation + Ledger Credit
            $payment = null;
            if ($paid > 0.005) {
                $receiptNumber = NumberSequence::next($gymId, 'receipt');
                $payDate = $r->paymentDate ? Carbon::parse($r->paymentDate)->toDateString() : now()->toDateString();
                if ($r->opening) {
                    // Paid before the app: never today, so it stays out of today's collection and cash drawer
                    $payDate = min($bookDate, now()->subDay()->toDateString());
                }
                $payMethod = $r->opening ? 'opening_balance' : $r->paymentMethod;

                $payment = Payment::create([
                    'gym_id' => $gymId,
                    'branch_id' => $branchId,
                    'member_id' => $member->id,
                    'member_membership_id' => $membership->id,
                    'invoice_id' => $invoice->id,
                    'receipt_number' => $receiptNumber,
                    'type' => 'payment',
                    'client_uuid' => $clientUuid,
                    'amount' => $paid,
                    'discount_amount' => $discountAmount,
                    'balance_after_payment' => $balanceDue,
                    'payment_method' => $payMethod,
                    'payment_date' => $payDate,
                    'reference_id' => $r->referenceId,
                    'status' => 'completed',
                    'notes' => $r->notes,
                    'collected_by_user_id' => $r->actor->id,
                ]);

                PaymentAllocation::create([
                    'gym_id' => $gymId,
                    'payment_id' => $payment->id,
                    'invoice_id' => $invoice->id,
                    'amount' => $paid,
                    'allocated_at' => now(),
                    'allocated_by_user_id' => $r->actor->id,
                ]);

                MemberLedger::create([
                    'gym_id' => $gymId,
                    'branch_id' => $branchId,
                    'member_id' => $member->id,
                    'type' => 'payment',
                    'reference_type' => 'payment',
                    'reference_id' => $payment->id,
                    'description' => $r->opening ? "Opening balance already paid #{$receiptNumber}" : "Payment #{$receiptNumber} via " . strtoupper($r->paymentMethod),
                    'debit' => 0,
                    'credit' => $paid,
                    'running_balance' => round(max(0.0, $runningAfterDebit - $paid), 2),
                    'transaction_date' => $payDate,
                    'created_by_user_id' => $r->actor->id,
                ]);
            }

            // 10. Sync aggregate balances & member status
            $member->recalculateBalances();
            $member->syncStatusFromMemberships();

            AuditLog::record($r->opening ? 'membership.imported' : 'membership.sold', [
                'member_id' => $member->id,
                'membership_id' => $membership->id,
                'invoice_id' => $invoice->id,
                'invoice_number' => $invoiceNumber,
                'plan_id' => $r->plan->id,
                'plan_name' => $r->plan->name,
                'final_price' => $finalPrice,
                'paid_amount' => $paid,
                'end_date' => $endDate->toDateString(),
                'source' => $r->source,
            ], $branchId);

            return new SaleResult(
                membership: $membership->load(['plan', 'trainer']),
                invoice: $invoice->fresh(),
                payment: $payment?->load(['member', 'branch', 'membership.plan']),
                member: $member->fresh(['primaryBranch', 'activeMembership.plan', 'trainer']),
                idempotent: false,
            );
        });
    }

    /**
     * Normalize an Indian phone number to its last 10 digits.
     */
    public static function normalizePhone(?string $raw): string
    {
        $digits = preg_replace('/\D/', '', (string) $raw) ?? '';
        if (strlen($digits) >= 10) {
            return substr($digits, -10);
        }

        return $digits;
    }

    /**
     * Enforce unique normalized phone within the gym unless explicitly allowed for families.
     */
    public static function assertUniquePhone(
        int $gymId,
        string $rawPhone,
        bool $allowDuplicate = false,
        ?int $ignoreMemberId = null
    ): string {
        $normalized = self::normalizePhone($rawPhone);

        if ($allowDuplicate || strlen($normalized) < 10) {
            return $normalized;
        }

        $query = Member::where('gym_id', $gymId)
            ->whereIn(
                DB::raw("REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')"),
                [$normalized, "91{$normalized}", "0{$normalized}"]
            );

        if ($ignoreMemberId !== null) {
            $query->where('id', '!=', $ignoreMemberId);
        }

        $existing = $query->first();
        if ($existing) {
            throw new DuplicatePhoneException($existing);
        }

        return $normalized;
    }

    private function buildReplayResult(MemberMembership $membership, ?Payment $knownPayment = null): SaleResult
    {
        $invoice = Invoice::where('gym_id', $membership->gym_id)
            ->where('member_membership_id', $membership->id)
            ->first();

        $payment = $knownPayment ?? Payment::where('gym_id', $membership->gym_id)
            ->where('member_membership_id', $membership->id)
            ->where('type', 'payment')
            ->first();

        $member = Member::where('gym_id', $membership->gym_id)
            ->with(['primaryBranch', 'activeMembership.plan', 'trainer'])
            ->findOrFail($membership->member_id);

        return new SaleResult(
            membership: $membership->load(['plan', 'trainer']),
            invoice: $invoice,
            payment: $payment?->load(['member', 'branch', 'membership.plan']),
            member: $member,
            idempotent: true,
        );
    }
}
