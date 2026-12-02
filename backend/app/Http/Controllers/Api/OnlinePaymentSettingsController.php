<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Services\PaymentGatewayException;
use App\Services\RazorpayService;
use App\Support\CurrentGym;
use Illuminate\Http\Request;

class OnlinePaymentSettingsController extends Controller
{
    public function show()
    {
        $gym = CurrentGym::get();

        return response()->json($this->present($gym));
    }

    public function update(Request $request)
    {
        $gym = CurrentGym::get();

        $rules = [
            'razorpay_key_id' => ['nullable', 'string', 'max:120'],
            'razorpay_key_secret' => ['nullable', 'string', 'max:255'],
            'razorpay_webhook_secret' => ['nullable', 'string', 'max:255'],
            'online_payments_enabled' => ['sometimes', 'boolean'],
        ];

        if ($request->filled('razorpay_key_id')) {
            $rules['razorpay_key_id'][] = 'regex:/^rzp_(test|live)_[A-Za-z0-9]+$/';
        }

        $validated = $request->validate($rules);

        $newKeyId = $request->filled('razorpay_key_id')
            ? trim((string) $validated['razorpay_key_id'])
            : $gym->razorpay_key_id;

        $newKeySecret = $request->filled('razorpay_key_secret')
            ? trim((string) $validated['razorpay_key_secret'])
            : $gym->razorpay_key_secret;

        $newWebhookSecret = $request->filled('razorpay_webhook_secret')
            ? trim((string) $validated['razorpay_webhook_secret'])
            : $gym->razorpay_webhook_secret;

        $enabled = array_key_exists('online_payments_enabled', $validated)
            ? (bool) $validated['online_payments_enabled']
            : (bool) $gym->online_payments_enabled;

        if ($enabled && (trim((string) $newKeyId) === '' || trim((string) $newKeySecret) === '')) {
            return response()->json([
                'message' => 'Razorpay Key ID and Key Secret are required to enable online payments.',
                'errors' => [
                    'online_payments_enabled' => ['Razorpay Key ID and Key Secret are required before enabling.'],
                ],
            ], 422);
        }

        $gym->update([
            'razorpay_key_id' => $newKeyId,
            'razorpay_key_secret' => $newKeySecret,
            'razorpay_webhook_secret' => $newWebhookSecret,
            'online_payments_enabled' => $enabled,
        ]);

        AuditLog::record('settings.online_payments_updated', [
            'enabled' => $enabled,
            'has_key_id' => trim((string) $newKeyId) !== '',
            'has_secret' => trim((string) $newKeySecret) !== '',
            'has_webhook_secret' => trim((string) $newWebhookSecret) !== '',
        ]);

        return response()->json(array_merge(
            ['message' => 'Online payment settings saved.'],
            $this->present($gym->fresh())
        ));
    }

    public function test()
    {
        $gym = CurrentGym::get();
        $keyId = trim((string) $gym->razorpay_key_id);
        $keySecret = trim((string) $gym->razorpay_key_secret);

        if ($keyId === '' || $keySecret === '') {
            return response()->json([
                'ok' => false,
                'message' => 'Please save both Razorpay Key ID and Key Secret before testing.',
            ], 422);
        }

        try {
            $service = new RazorpayService($keyId, $keySecret);
            $order = $service->createOrder(100, 'TEST-' . $gym->id . '-' . time(), [
                'type' => 'connection_test',
                'gym_id' => $gym->id,
            ]);

            return response()->json([
                'ok' => true,
                'message' => 'Connection successful. ₹1 test order created cleanly (no charge made).',
                'order_id' => $order['id'],
            ]);
        } catch (PaymentGatewayException $e) {
            return response()->json([
                'ok' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    private function present($gym): array
    {
        $keyId = trim((string) $gym->razorpay_key_id);
        $maskedKey = null;

        if ($keyId !== '') {
            if (preg_match('/^(rzp_(?:test|live)_)(.+)$/', $keyId, $m)) {
                $maskedKey = $m[1] . '••••' . substr($m[2], -4);
            } else {
                $maskedKey = '••••' . substr($keyId, -4);
            }
        }

        $appUrl = rtrim((string) config('app.url', ''), '/');

        return [
            'enabled' => (bool) $gym->online_payments_enabled,
            'key_id_masked' => $maskedKey,
            'has_secret' => trim((string) $gym->razorpay_key_secret) !== '',
            'has_webhook_secret' => trim((string) $gym->razorpay_webhook_secret) !== '',
            'webhook_url' => "{$appUrl}/api/webhooks/razorpay/gym/{$gym->slug}",
        ];
    }
}
