<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PaymentGatewayException extends \RuntimeException
{
}

class RazorpayService
{
    public function __construct(
        protected string $keyId,
        protected string $keySecret,
        protected ?string $webhookSecret = null,
    ) {
    }

    public function keyId(): string
    {
        return $this->keyId;
    }

    public function isFake(): bool
    {
        return false;
    }

    /**
     * Create an order on Razorpay Orders API using Laravel Http client (10s timeout).
     *
     * @throws PaymentGatewayException
     */
    public function createOrder(int $amountPaise, string $receipt, array $notes = []): array
    {
        if ($amountPaise < 100) {
            throw new PaymentGatewayException('Order amount must be at least ₹1.');
        }

        $safeReceipt = substr(trim($receipt), 0, 40);
        if ($safeReceipt === '') {
            $safeReceipt = 'ORD-' . strtoupper(Str::random(10));
        }

        $safeNotes = [];
        foreach ($notes as $k => $v) {
            if ($v !== null) {
                $safeNotes[(string) $k] = is_scalar($v) ? $v : json_encode($v);
            }
        }

        try {
            $response = Http::withBasicAuth($this->keyId, $this->keySecret)
                ->timeout(10)
                ->acceptJson()
                ->asJson()
                ->post('https://api.razorpay.com/v1/orders', [
                    'amount' => $amountPaise,
                    'currency' => 'INR',
                    'receipt' => $safeReceipt,
                    'notes' => $safeNotes,
                ]);
        } catch (\Throwable $e) {
            Log::warning('Razorpay order API connection failed', [
                'receipt' => $safeReceipt,
                'error' => $e->getMessage(),
            ]);
            throw new PaymentGatewayException('Unable to reach Razorpay. Please try again.');
        }

        if (!$response->successful()) {
            $desc = $response->json('error.description')
                ?? $response->json('error.reason')
                ?? $response->json('message')
                ?? 'Razorpay rejected the order request.';

            Log::warning('Razorpay order API returned non-2xx', [
                'status' => $response->status(),
                'receipt' => $safeReceipt,
                'error' => $desc,
            ]);

            throw new PaymentGatewayException((string) $desc);
        }

        $data = $response->json();
        if (!is_array($data) || empty($data['id'])) {
            throw new PaymentGatewayException('Invalid response received from Razorpay.');
        }

        return $data;
    }

    /**
     * Verify Razorpay Checkout HMAC-SHA256 signature.
     */
    public function verifyCheckoutSignature(string $orderId, string $paymentId, string $signature): bool
    {
        if ($orderId === '' || $paymentId === '' || $signature === '' || $this->keySecret === '') {
            return false;
        }

        $expected = hash_hmac('sha256', "{$orderId}|{$paymentId}", $this->keySecret);

        return hash_equals($expected, $signature);
    }

    /**
     * Verify Razorpay Webhook HMAC-SHA256 signature against the exact raw request body.
     */
    public function verifyWebhookSignature(string $rawBody, ?string $header): bool
    {
        if ($this->webhookSecret === null || trim($this->webhookSecret) === '') {
            return false;
        }

        if ($header === null || trim($header) === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $rawBody, $this->webhookSecret);

        return hash_equals($expected, trim($header));
    }
}

class FakeRazorpayService extends RazorpayService
{
    public function __construct(string $keyId = 'rzp_test_fake_local', ?string $webhookSecret = null)
    {
        parent::__construct($keyId, 'fake_local_secret', $webhookSecret);
    }

    public function isFake(): bool
    {
        return true;
    }

    public function createOrder(int $amountPaise, string $receipt, array $notes = []): array
    {
        if ($amountPaise < 100) {
            throw new PaymentGatewayException('Order amount must be at least ₹1.');
        }

        return [
            'id' => 'order_fake_' . Str::random(14),
            'entity' => 'order',
            'amount' => $amountPaise,
            'currency' => 'INR',
            'receipt' => substr(trim($receipt), 0, 40),
            'status' => 'created',
            'notes' => $notes,
            'fake' => true,
        ];
    }

    public function verifyCheckoutSignature(string $orderId, string $paymentId, string $signature): bool
    {
        return $orderId !== '' && $paymentId !== '' && hash_equals('fake_ok', $signature);
    }
}
