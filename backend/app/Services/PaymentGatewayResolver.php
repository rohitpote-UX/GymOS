<?php

namespace App\Services;

use App\Models\Gym;

// Ensure PaymentGatewayException and FakeRazorpayService definitions are loaded
require_once __DIR__ . '/RazorpayService.php';

class PaymentGatewayResolver
{
    /**
     * Fake checkout is strictly restricted to local/testing with explicit config flag.
     */
    public function isFakeMode(): bool
    {
        return app()->environment(['local', 'testing']) && (bool) config('services.payments.fake', false);
    }

    /**
     * Resolve Razorpay gateway for the SaaS platform account (gym subscriptions only).
     */
    public function forPlatform(): ?RazorpayService
    {
        $keyId = trim((string) config('services.razorpay.key_id', ''));
        $keySecret = trim((string) config('services.razorpay.key_secret', ''));
        $webhookSecret = trim((string) config('services.razorpay.webhook_secret', '')) ?: null;

        if ($keyId !== '' && $keySecret !== '') {
            return new RazorpayService($keyId, $keySecret, $webhookSecret);
        }

        if ($this->isFakeMode()) {
            return new FakeRazorpayService('rzp_test_fake_platform', $webhookSecret);
        }

        return null;
    }

    /**
     * Resolve platform gateway strictly for webhook verification (never falls back to fake).
     */
    public function forPlatformWebhook(): ?RazorpayService
    {
        $webhookSecret = trim((string) config('services.razorpay.webhook_secret', ''));
        if ($webhookSecret === '') {
            return null;
        }

        return new RazorpayService(
            trim((string) config('services.razorpay.key_id', '')) ?: 'platform',
            trim((string) config('services.razorpay.key_secret', '')) ?: 'unused',
            $webhookSecret
        );
    }

    /**
     * Resolve Razorpay gateway for a gym's own merchant account (visitor passes & member dues).
     */
    public function forGym(Gym $gym): ?RazorpayService
    {
        if ($gym->hasOnlinePayments()) {
            return new RazorpayService(
                trim((string) $gym->razorpay_key_id),
                trim((string) $gym->razorpay_key_secret),
                trim((string) ($gym->razorpay_webhook_secret ?? '')) ?: null
            );
        }

        if ($this->isFakeMode()) {
            return new FakeRazorpayService('rzp_test_fake_gym_' . $gym->id);
        }

        return null;
    }

    /**
     * Resolve gym gateway strictly for webhook verification (must be enabled with a webhook secret).
     */
    public function forGymWebhook(Gym $gym): ?RazorpayService
    {
        $webhookSecret = trim((string) ($gym->razorpay_webhook_secret ?? ''));
        if (!$gym->online_payments_enabled || $webhookSecret === '') {
            return null;
        }

        return new RazorpayService(
            trim((string) ($gym->razorpay_key_id ?? '')) ?: 'gym_' . $gym->id,
            trim((string) ($gym->razorpay_key_secret ?? '')) ?: 'unused',
            $webhookSecret
        );
    }
}
