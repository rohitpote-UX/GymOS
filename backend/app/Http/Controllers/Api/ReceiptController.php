<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GymAsset;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

class ReceiptController extends Controller
{
    /**
     * Generate a 180-day signed API URL for a payment receipt (authenticated staff).
     */
    public function link(int $id): JsonResponse
    {
        $payment = Payment::findOrFail($id);
        $signedApiUrl = URL::temporarySignedRoute(
            'receipts.show',
            now()->addDays(180),
            ['payment' => $payment->id]
        );
        $signedRelative = URL::temporarySignedRoute(
            'receipts.show',
            now()->addDays(180),
            ['payment' => $payment->id],
            false
        );

        $query = parse_url($signedRelative, PHP_URL_QUERY);
        $querySuffix = $query ? "?{$query}" : '';

        return response()->json([
            'payment_id' => $payment->id,
            'receipt_number' => $payment->receipt_number,
            'signed_api_url' => $signedApiUrl,
            'signed_api_path' => $signedRelative,
            'public_path' => "/r/{$payment->id}{$querySuffix}",
            'query' => $querySuffix,
        ]);
    }

    /**
     * Public signed receipt endpoint exposing minimal non-sensitive receipt fields only.
     */
    public function show(Request $request, int $payment): JsonResponse
    {
        if (!$request->hasValidSignature() && !$request->hasValidSignature(false)) {
            return response()->json(['message' => 'Invalid or expired receipt link.'], 403);
        }

        $record = Payment::withoutGlobalScopes()
            ->with('gym')
            ->findOrFail($payment);

        $gym = $record->gym;
        $gymId = (int) $record->gym_id;
        $settings = $gym?->settings ?? [];

        $member = Member::withoutGlobalScope('gym')
            ->where('gym_id', $gymId)
            ->find($record->member_id);

        $membership = $record->member_membership_id
            ? MemberMembership::withoutGlobalScope('gym')
                ->where('gym_id', $gymId)
                ->find($record->member_membership_id)
            : null;

        $planId = $membership?->membership_plan_id ?? $membership?->plan_id ?? null;
        $plan = $planId
            ? MembershipPlan::withoutGlobalScope('gym')
                ->where('gym_id', $gymId)
                ->find($planId)
            : null;

        $invoice = $record->invoice_id
            ? Invoice::withoutGlobalScope('gym')
                ->where('gym_id', $gymId)
                ->find($record->invoice_id)
            : null;

        $hasLogo = $gym
            ? GymAsset::where('gym_id', $gymId)->where('kind', 'logo')->exists()
            : false;

        $isVoided = Payment::withoutGlobalScope('gym')
            ->where('gym_id', $gymId)
            ->where('refund_payment_id', $record->id)
            ->where('type', 'refund')
            ->where('status', 'completed')
            ->exists();

        $remainingDue = round(max(0.0, (float) ($member?->outstanding_balance ?? $invoice?->balance_due ?? 0)), 2);

        $prefLang = $settings['receipt_language'] ?? 'member';
        $memberLang = $member && isset($member->language) ? $member->language : null;
        $resolvedLanguage = in_array($prefLang, ['en', 'hi', 'mr'], true)
            ? $prefLang
            : (in_array($memberLang, ['en', 'hi', 'mr'], true) ? $memberLang : 'en');

        $payload = [
            'gym' => [
                'name' => $gym?->name,
                'phone' => $gym?->phone,
                'logo_url' => ($hasLogo && $gym?->slug)
                    ? "/api/gyms/{$gym->slug}/icons/logo.png?v={$gym->assets_version}"
                    : null,
            ],
            'receipt_number' => $record->receipt_number,
            'date' => $record->payment_date?->toDateString(),
            'amount' => (float) $record->amount,
            'payment_method' => $record->payment_method,
            'status' => $record->status,
            'voided' => $isVoided,
            'member' => [
                'first_name' => $member?->first_name,
                'code' => $member?->member_code,
            ],
            'plan' => $plan ? [
                'name' => $plan->name,
                'valid_till' => $membership?->end_date?->toDateString(),
            ] : null,
            'remaining_due' => $remainingDue,
            'footer' => $settings['receipt_footer'] ?? null,
            'language' => $resolvedLanguage,
        ];

        $gstEnabled = !empty($settings['gst_enabled']);
        if ($gstEnabled && $invoice && ((float) $invoice->tax_amount > 0 || (float) $invoice->tax_rate > 0)) {
            $taxAmount = round((float) $invoice->tax_amount, 2);
            $cgst = round($taxAmount / 2.0, 2);
            $sgst = round($taxAmount - $cgst, 2);

            $payload['gst'] = [
                'gstin' => $settings['gstin'] ?? null,
                'sac_code' => $settings['sac_code'] ?? null,
                'taxable_amount' => round((float) $invoice->taxable_amount, 2),
                'tax_rate' => round((float) $invoice->tax_rate, 2),
                'cgst' => $cgst,
                'sgst' => $sgst,
                'tax_amount' => $taxAmount,
            ];
        }

        return response()->json($payload);
    }
}
