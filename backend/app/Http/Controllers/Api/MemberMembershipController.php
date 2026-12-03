<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Member;
use App\Models\MemberLedger;
use App\Models\MemberMembership;
use App\Models\MemberMembershipFreeze;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Services\MembershipSaleService;
use App\Services\NumberSequence;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MemberMembershipController extends Controller
{
    /**
     * Renew or purchase a new membership for a member.
     */
    public function renew(Request $request)
    {
        $validated = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'membership_plan_id' => ['required', 'exists:membership_plans,id'],
            'paid_amount' => ['required', 'numeric', 'min:0'],
            'discount_type' => ['nullable', 'in:fixed,percentage,none'],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'discount_amount' => ['nullable', 'numeric', 'min:0'],
            'discount_reason' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
            'payment_method' => ['required', 'in:cash,upi,card,online,bank_transfer,cheque'],
            'reference_id' => ['nullable', 'string', 'max:100'],
            'start_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'client_uuid' => ['nullable', 'uuid'],
            'force' => ['nullable', 'boolean'],
        ]);

        $member = Member::findOrFail($validated['member_id']);
        $plan = MembershipPlan::findOrFail($validated['membership_plan_id']);
        $branchId = $member->primary_branch_id ?: CurrentBranch::id();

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
            'paid_amount' => (float) $validated['paid_amount'],
            'payment_method' => $validated['payment_method'],
            'reference_id' => $validated['reference_id'] ?? null,
            'discount_type' => $discountType,
            'discount_value' => $discountVal,
            'discount_reason' => $validated['discount_reason'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'client_uuid' => $validated['client_uuid'] ?? null,
            'source' => 'renewal',
            'force' => $request->boolean('force'),
        ]);

        return response()->json([
            'message' => "Membership for {$sale->member->full_name} activated successfully until {$sale->membership->end_date->toDateString()}.",
            'membership' => $sale->membership->load(['plan', 'trainer']),
            'invoice' => $sale->invoice,
            'payment' => $sale->payment,
            'member' => $sale->member->fresh(['activeMembership.plan']),
        ], $sale->idempotent ? 200 : 201);
    }

    /**
     * Freeze an active membership.
     */
    public function freeze(Request $request, int $id)
    {
        $membership = MemberMembership::with(['plan', 'member'])->findOrFail($id);

        if (!$membership->isValidOn(now())) {
            return response()->json(['message' => 'Only currently active, non-expired memberships can be frozen.'], 422);
        }

        $validated = $request->validate([
            'freeze_days' => ['required', 'integer', 'min:1', 'max:180'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $maxAllowed = $membership->plan->max_freeze_days ?: 60;
        if (($membership->freeze_days_used + $validated['freeze_days']) > $maxAllowed) {
            return response()->json([
                'message' => "This plan permits a maximum of {$maxAllowed} freeze days. ({$membership->freeze_days_used} days already used).",
            ], 422);
        }

        return DB::transaction(function () use ($membership, $validated, $request) {
            $today = now()->startOfDay();
            $plannedEndDate = MemberMembership::endDateFor($today, (int) $validated['freeze_days'])->toDateString();

            $membership->update([
                'status' => 'frozen',
                'freeze_start_date' => $today->toDateString(),
                'freeze_end_date' => $plannedEndDate,
                'freeze_reason' => $validated['reason'],
            ]);

            if ($membership->member) {
                $membership->member->syncStatusFromMemberships($today);
            }

            MemberMembershipFreeze::create([
                'gym_id' => CurrentGym::require(),
                'member_membership_id' => $membership->id,
                'freeze_date' => $today->toDateString(),
                'days' => $validated['freeze_days'],
                'reason' => $validated['reason'],
                'processed_by_user_id' => $request->user()->id,
            ]);

            AuditLog::record('membership.frozen', [
                'membership_id' => $membership->id,
                'days' => $validated['freeze_days'],
                'freeze_end_date' => $plannedEndDate,
                'reason' => $validated['reason'],
            ], $membership->branch_id);

            return response()->json([
                'message' => "Membership frozen successfully.",
                'membership' => $membership->fresh(['plan', 'freezes']),
            ]);
        });
    }

    /**
     * Unfreeze membership and push expiry date forward by frozen duration.
     */
    public function unfreeze(Request $request, int $id)
    {
        $membership = MemberMembership::findOrFail($id);

        if ($membership->status !== 'frozen') {
            return response()->json(['message' => 'Membership is not currently frozen.'], 422);
        }

        $result = $membership->endFreeze(now(), $request->user());

        return response()->json([
            'message' => "Membership unfreezed. Expiry date extended by {$result['frozen_days']} days to {$result['new_end_date']}.",
            'membership' => $result['membership'],
        ]);
    }

    /**
     * Manually extend membership days with audit reason.
     */
    public function extend(Request $request, int $id)
    {
        $membership = MemberMembership::findOrFail($id);

        $validated = $request->validate([
            'days' => ['required', 'integer', 'min:1', 'max:365'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $newEndDate = $membership->end_date->copy()->addDays($validated['days']);

        $membership->update([
            'end_date' => $newEndDate->toDateString(),
            'extended_days' => $membership->extended_days + $validated['days'],
            'extension_reason' => $validated['reason'],
        ]);

        AuditLog::record('membership.extended', [
            'membership_id' => $membership->id,
            'days' => $validated['days'],
            'reason' => $validated['reason'],
            'new_end_date' => $newEndDate->toDateString(),
        ], $membership->branch_id);

        return response()->json([
            'message' => "Membership extended by {$validated['days']} days until {$newEndDate->toDateString()}.",
            'membership' => $membership->fresh('plan'),
        ]);
    }

    /**
     * Cancel membership with optional refund payment.
     */
    public function cancel(Request $request, int $id)
    {
        $membership = MemberMembership::with('member')->findOrFail($id);

        if ($membership->status === 'cancelled') {
            return response()->json(['message' => 'Membership is already cancelled.'], 422);
        }

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
            'refund_amount' => ['nullable', 'numeric', 'min:0'],
            'refund_payment_method' => ['nullable', 'in:cash,upi,bank_transfer,card,cheque'],
        ]);

        return DB::transaction(function () use ($membership, $validated, $request) {
            $refundAmount = round((float) ($validated['refund_amount'] ?? 0), 2);

            if ($refundAmount > 0.005) {
                $alreadyRefunded = (float) Payment::where('gym_id', $membership->gym_id)
                    ->where('member_membership_id', $membership->id)
                    ->where('type', 'refund')
                    ->where('status', 'completed')
                    ->sum('amount');

                $paidOnMembership = (float) Payment::where('gym_id', $membership->gym_id)
                    ->where('member_membership_id', $membership->id)
                    ->where('type', 'payment')
                    ->where('status', 'completed')
                    ->sum('amount');

                $refundableCap = round(max((float) $membership->price_paid, $paidOnMembership) - $alreadyRefunded, 2);
                if ($refundAmount > $refundableCap + 0.005) {
                    return response()->json([
                        'message' => 'Refund amount exceeds refundable amount (₹' . number_format(max(0.0, $refundableCap), 2, '.', '') . ').',
                    ], 422);
                }
            }

            $membership->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
                'cancellation_reason' => $validated['reason'],
                'refund_amount' => $refundAmount,
            ]);

            // If a refund is given, record refund payment & member ledger credit
            if ($refundAmount > 0.005) {
                $receiptNumber = NumberSequence::next($membership->gym_id, 'refund');

                $payment = Payment::create([
                    'gym_id' => CurrentGym::require(),
                    'branch_id' => $membership->branch_id,
                    'member_id' => $membership->member_id,
                    'member_membership_id' => $membership->id,
                    'receipt_number' => $receiptNumber,
                    'type' => 'refund',
                    'amount' => $refundAmount,
                    'payment_method' => $validated['refund_payment_method'] ?? 'cash',
                    'payment_date' => now()->toDateString(),
                    'status' => 'completed',
                    'notes' => "Refund for cancellation: {$validated['reason']}",
                    'collected_by_user_id' => $request->user()->id,
                ]);

                MemberLedger::create([
                    'gym_id' => CurrentGym::require(),
                    'branch_id' => $membership->branch_id,
                    'member_id' => $membership->member_id,
                    'type' => 'refund',
                    'reference_type' => 'payment',
                    'reference_id' => $payment->id,
                    'description' => "Refund #{$receiptNumber}: {$validated['reason']}",
                    'debit' => 0,
                    'credit' => $refundAmount,
                    'running_balance' => max(0, $membership->member->outstanding_balance - $refundAmount),
                    'transaction_date' => now()->toDateString(),
                    'created_by_user_id' => $request->user()->id,
                ]);
            }

            $membership->member->recalculateBalances();

            AuditLog::record('membership.cancelled', [
                'membership_id' => $membership->id,
                'refund_amount' => $refundAmount,
                'reason' => $validated['reason'],
            ], $membership->branch_id);

            return response()->json([
                'message' => 'Membership cancelled successfully.',
                'membership' => $membership->fresh('plan'),
                'member' => $membership->member->fresh(),
            ]);
        });
    }
}
