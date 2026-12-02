<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Gym;
use App\Models\SaasOrder;
use App\Models\SaasPayment;
use App\Models\SaasPlan;
use App\Services\PaymentGatewayException;
use App\Services\PaymentGatewayResolver;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BillingController extends Controller
{
    /**
     * Show Gym SaaS Subscription status & available plans.
     */
    public function index(PaymentGatewayResolver $resolver)
    {
        $gym = CurrentGym::get();
        $plans = SaasPlan::where('is_active', true)->orderBy('sort_order')->get();
        $payments = SaasPayment::where('gym_id', $gym->id)->latest()->take(10)->get();
        $platformGateway = $resolver->forPlatform();

        return response()->json([
            'gym' => [
                'id' => $gym->id,
                'name' => $gym->name,
                'status' => $gym->status,
                'is_trial' => $gym->status === Gym::STATUS_TRIAL,
                'trial_ends_at' => $gym->trial_ends_at?->toIso8601String(),
                'subscription_expires_at' => $gym->subscription_expires_at?->toIso8601String(),
                'expired' => $gym->isExpired(),
                'plan' => $gym->plan,
            ],
            'plans' => $plans,
            'recent_payments' => $payments,
            'online_pay_available' => $platformGateway !== null,
            'razorpay_key_id' => $platformGateway?->keyId(),
            'fake' => $platformGateway?->isFake() ?? false,
        ]);
    }

    /**
     * Create Razorpay Order for plan upgrade/renewal on the platform account.
     */
    public function order(Request $request, PaymentGatewayResolver $resolver)
    {
        $validated = $request->validate([
            'plan_id' => ['required', 'exists:saas_plans,id'],
            'interval' => ['nullable', 'in:month,year'],
        ]);

        $platformGateway = $resolver->forPlatform();
        if (!$platformGateway) {
            return response()->json([
                'code' => 'online_pay_off',
                'message' => 'Online payment is not set up yet. Please contact support to renew.',
            ], 503);
        }

        $gym = CurrentGym::get();
        $plan = SaasPlan::findOrFail($validated['plan_id']);
        $interval = $validated['interval'] ?? $plan->interval;

        $amount = $interval === 'year' ? round((float) $plan->price * 10, 2) : round((float) $plan->price, 2);
        $amountPaise = (int) round($amount * 100);
        $receipt = 'SAAS-' . $gym->id . '-' . strtoupper(Str::random(8));

        $saasOrder = SaasOrder::create([
            'gym_id' => $gym->id,
            'saas_plan_id' => $plan->id,
            'razorpay_order_id' => 'pending_' . Str::random(14),
            'amount' => $amount,
            'currency' => 'INR',
            'interval' => $interval,
            'status' => 'created',
            'receipt' => $receipt,
        ]);

        try {
            $rpOrder = $platformGateway->createOrder($amountPaise, $receipt, [
                'type' => 'saas',
                'gym_id' => (string) $gym->id,
                'saas_order_id' => (string) $saasOrder->id,
            ]);
        } catch (PaymentGatewayException $e) {
            $saasOrder->delete();

            return response()->json([
                'code' => 'gateway_error',
                'message' => $e->getMessage(),
            ], 502);
        }

        $orderId = $rpOrder['id'];
        $saasOrder->update(['razorpay_order_id' => $orderId]);

        $payload = [
            'order' => $saasOrder->fresh(),
            'razorpay_order_id' => $orderId,
            'razorpay_key_id' => $platformGateway->keyId(),
            'amount_in_paise' => $amountPaise,
            'currency' => 'INR',
            'plan' => $plan,
        ];

        if ($platformGateway->isFake()) {
            $payload['fake'] = true;
        }

        return response()->json($payload);
    }

    /**
     * Verify checkout signature and extend gym subscription atomically.
     */
    public function verify(Request $request, PaymentGatewayResolver $resolver)
    {
        $validated = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        $platformGateway = $resolver->forPlatform();
        if (!$platformGateway) {
            return response()->json([
                'code' => 'online_pay_off',
                'message' => 'Online payment is not set up yet. Please contact support to renew.',
            ], 503);
        }

        $gymId = CurrentGym::require();

        return DB::transaction(function () use ($validated, $platformGateway, $gymId) {
            $order = SaasOrder::where('gym_id', $gymId)
                ->where('razorpay_order_id', $validated['razorpay_order_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'paid') {
                $existing = SaasPayment::where('saas_order_id', $order->id)->first();
                if ($existing) {
                    return response()->json([
                        'message' => 'Payment already processed.',
                        'gym' => CurrentGym::get()?->fresh('plan'),
                        'payment' => $existing,
                    ]);
                }
            }

            if (!$platformGateway->verifyCheckoutSignature(
                $validated['razorpay_order_id'],
                $validated['razorpay_payment_id'],
                $validated['razorpay_signature']
            )) {
                return response()->json([
                    'message' => 'Payment could not be verified.',
                ], 422);
            }

            $applied = $this->applySaasPayment($order, $validated['razorpay_payment_id'], $validated);

            return response()->json([
                'message' => "Payment successful. Gym subscription active until {$applied['payment']->period_end->toDateString()}.",
                'gym' => $applied['gym'],
                'payment' => $applied['payment'],
            ]);
        });
    }

    /**
     * Authoritative, idempotent SaaS subscription fulfillment shared by verify & webhook.
     */
    public function applySaasPayment(SaasOrder $order, string $paymentId, array $payload = []): array
    {
        return CurrentGym::run($order->gym_id, function () use ($order, $paymentId, $payload) {
            return DB::transaction(function () use ($order, $paymentId, $payload) {
                $lockedOrder = SaasOrder::withoutGlobalScopes()
                    ->where('id', $order->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $existingPayment = SaasPayment::withoutGlobalScopes()
                    ->where('razorpay_payment_id', $paymentId)
                    ->first();

                if ($existingPayment) {
                    $gym = Gym::withoutGlobalScopes()->with('plan')->findOrFail($lockedOrder->gym_id);

                    return [
                        'already_processed' => true,
                        'payment' => $existingPayment,
                        'gym' => $gym,
                    ];
                }

                $gym = Gym::withoutGlobalScopes()->lockForUpdate()->findOrFail($lockedOrder->gym_id);
                $plan = SaasPlan::findOrFail($lockedOrder->saas_plan_id);

                $baseDate = ($gym->subscription_expires_at && $gym->subscription_expires_at->isFuture())
                    ? $gym->subscription_expires_at
                    : now();

                $periodEnd = $lockedOrder->interval === 'year'
                    ? $baseDate->copy()->addYear()
                    : $baseDate->copy()->addMonth();

                $payment = SaasPayment::create([
                    'gym_id' => $gym->id,
                    'saas_order_id' => $lockedOrder->id,
                    'saas_plan_id' => $plan->id,
                    'razorpay_payment_id' => $paymentId,
                    'razorpay_order_id' => $lockedOrder->razorpay_order_id,
                    'amount' => $lockedOrder->amount,
                    'currency' => $lockedOrder->currency,
                    'period_start' => now(),
                    'period_end' => $periodEnd,
                    'payload' => $payload,
                ]);

                $lockedOrder->update(['status' => 'paid']);

                $gym->update([
                    'status' => Gym::STATUS_ACTIVE,
                    'saas_plan_id' => $plan->id,
                    'subscription_expires_at' => $periodEnd,
                ]);

                AuditLog::withoutGlobalScope('gym')->create([
                    'gym_id' => $gym->id,
                    'branch_id' => null,
                    'user_id' => auth()->id(),
                    'event' => 'gym.subscription_renewed',
                    'payload' => [
                        'plan' => $plan->name,
                        'amount' => $lockedOrder->amount,
                        'period_end' => $periodEnd->toIso8601String(),
                        'payment_id' => $paymentId,
                    ],
                ]);

                return [
                    'already_processed' => false,
                    'payment' => $payment,
                    'gym' => $gym->fresh('plan'),
                ];
            });
        });
    }
}
