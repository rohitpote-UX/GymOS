<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\SaasOrder;
use App\Models\VisitorPass;
use App\Services\PaymentGatewayResolver;
use App\Services\VisitorPassService;
use App\Support\CurrentGym;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RazorpayWebhookController extends Controller
{
    public function __construct(
        protected PaymentGatewayResolver $resolver,
        protected VisitorPassService $visitorPassService,
    ) {
    }

    /**
     * Platform webhook: handles SaaS subscription renewals only.
     */
    public function platform(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $signature = $request->header('X-Razorpay-Signature');
        $gateway = $this->resolver->forPlatformWebhook();

        if (!$gateway || !$gateway->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return response()->json(['status' => 'ignored'], 200);
        }

        $event = $payload['event'] ?? '';
        if (!in_array($event, ['payment.captured', 'order.paid'], true)) {
            return response()->json(['status' => 'ignored'], 200);
        }

        $paymentEntity = $payload['payload']['payment']['entity'] ?? [];
        $orderEntity = $payload['payload']['order']['entity'] ?? [];
        $paymentId = $paymentEntity['id'] ?? null;
        $orderId = $paymentEntity['order_id'] ?? ($orderEntity['id'] ?? null);
        $notes = is_array($paymentEntity['notes'] ?? null) && !empty($paymentEntity['notes'])
            ? $paymentEntity['notes']
            : ($orderEntity['notes'] ?? []);

        if (!$paymentId || !$orderId || ($notes['type'] ?? null) !== 'saas') {
            return response()->json(['status' => 'ignored'], 200);
        }

        $order = SaasOrder::withoutGlobalScopes()
            ->where('razorpay_order_id', $orderId)
            ->first();

        if (!$order) {
            return response()->json(['status' => 'ignored'], 200);
        }

        if (!empty($notes['gym_id']) && (int) $notes['gym_id'] !== (int) $order->gym_id) {
            return response()->json(['status' => 'ignored'], 200);
        }

        if (!empty($notes['saas_order_id']) && (int) $notes['saas_order_id'] !== (int) $order->id) {
            return response()->json(['status' => 'ignored'], 200);
        }

        app(BillingController::class)->applySaasPayment($order, $paymentId, $paymentEntity);

        return response()->json(['status' => 'ok'], 200);
    }

    /**
     * Tenant gym webhook: handles visitor_pass and member invoice dues for the gym in URL.
     */
    public function gym(Request $request, string $gymSlug): JsonResponse
    {
        $gym = Gym::withoutGlobalScopes()->where('slug', $gymSlug)->first();
        $gateway = $gym ? $this->resolver->forGymWebhook($gym) : null;
        $rawBody = $request->getContent();
        $signature = $request->header('X-Razorpay-Signature');

        if (!$gym || !$gateway || !$gateway->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return response()->json(['status' => 'ignored'], 200);
        }

        return $this->processGymWebhookEvent($gym, $payload);
    }

    /**
     * Backward-compatible visitor pass webhook: locates gym via razorpay_order_id before verifying signature.
     */
    public function visitorPass(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        $paymentEntity = $payload['payload']['payment']['entity'] ?? [];
        $orderEntity = $payload['payload']['order']['entity'] ?? [];
        $orderId = $paymentEntity['order_id'] ?? ($orderEntity['id'] ?? null);

        $pass = $orderId
            ? VisitorPass::withoutGlobalScopes()->where('razorpay_order_id', $orderId)->first()
            : null;
        $gym = $pass ? Gym::withoutGlobalScopes()->find($pass->gym_id) : null;
        $gateway = $gym ? $this->resolver->forGymWebhook($gym) : null;
        $signature = $request->header('X-Razorpay-Signature');

        if (!$pass || !$gym || !$gateway || !$gateway->verifyWebhookSignature($rawBody, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 401);
        }

        return $this->processGymWebhookEvent($gym, $payload);
    }

    private function processGymWebhookEvent(Gym $gym, array $payload): JsonResponse
    {
        $event = $payload['event'] ?? '';
        if (!in_array($event, ['payment.captured', 'order.paid'], true)) {
            return response()->json(['status' => 'ignored'], 200);
        }

        $paymentEntity = $payload['payload']['payment']['entity'] ?? [];
        $orderEntity = $payload['payload']['order']['entity'] ?? [];
        $paymentId = $paymentEntity['id'] ?? null;
        $orderId = $paymentEntity['order_id'] ?? ($orderEntity['id'] ?? null);
        $notes = is_array($paymentEntity['notes'] ?? null) && !empty($paymentEntity['notes'])
            ? $paymentEntity['notes']
            : ($orderEntity['notes'] ?? []);

        if (!$paymentId || !$orderId) {
            return response()->json(['status' => 'ignored'], 200);
        }

        if ((int) ($notes['gym_id'] ?? 0) !== (int) $gym->id) {
            return response()->json(['status' => 'ignored'], 200);
        }

        $type = $notes['type'] ?? null;

        if ($type === 'visitor_pass') {
            CurrentGym::run($gym, function () use ($gym, $orderId, $paymentId, $notes) {
                $pass = VisitorPass::where('gym_id', $gym->id)
                    ->where('razorpay_order_id', $orderId)
                    ->first();

                if (!$pass) {
                    return;
                }

                if (!empty($notes['pass_code']) && $notes['pass_code'] !== $pass->pass_code) {
                    return;
                }

                $this->visitorPassService->markPassPaid($pass, $paymentId, null);
            });
        } elseif ($type === 'invoice') {
            CurrentGym::run($gym, function () use ($gym, $orderId, $paymentId, $notes) {
                if (Payment::where('gym_id', $gym->id)->where('reference_id', $paymentId)->exists()) {
                    return;
                }

                $invoice = Invoice::where('gym_id', $gym->id)
                    ->where('razorpay_order_id', $orderId)
                    ->first();

                if (!$invoice) {
                    return;
                }

                if (!empty($notes['invoice_id']) && (int) $notes['invoice_id'] !== (int) $invoice->id) {
                    return;
                }

                app(MemberPortalController::class)->fulfillOnlineInvoicePayment($invoice, $paymentId, null);
            });
        }

        return response()->json(['status' => 'ok'], 200);
    }
}
