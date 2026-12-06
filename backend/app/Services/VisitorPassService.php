<?php

namespace App\Services;

use App\Models\AttendanceLog;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\User;
use App\Models\VisitorPass;
use Illuminate\Support\Facades\DB;

class VisitorPassService
{
    /**
     * Calculate dynamic pricing with taxes for a given branch
     */
    public function getPassPricing(Branch $branch): array
    {
        $gym = $branch->gym ?? Gym::withoutGlobalScopes()->find($branch->gym_id);
        $gymSettings = $gym?->settings ?? [];
        $gateway = $gym ? app(PaymentGatewayResolver::class)->forGym($gym) : null;

        $enabled = (bool) ($branch->visitor_pass_enabled ?? true);
        if (isset($gymSettings['visitor_pass_enabled'])) {
            $enabled = $enabled && (bool) $gymSettings['visitor_pass_enabled'];
        }

        $basePrice = $branch->getEffectiveOneDayPassPrice();
        // GST only when the gym has switched it on (Phase 04B rule); the rate is the gym's own setting.
        $gstEnabled = (bool) ($gymSettings['gst_enabled'] ?? false);
        $gstRate = $gstEnabled
            ? (float) ($gymSettings['gst_rate'] ?? $branch->one_day_pass_gst_rate ?? 0)
            : 0.0;
        $gstAmount = round(($basePrice * $gstRate) / 100, 2);
        $totalAmount = round($basePrice + $gstAmount, 2);
        $accessHours = $branch->visitor_access_hours ?: ($gymSettings['visitor_access_hours'] ?? '06:00 AM - 10:00 PM');

        return [
            'enabled' => $enabled,
            'online_pay_available' => $gateway !== null,
            'fake' => $gateway?->isFake() ?? false,
            'base_price' => $basePrice,
            'gst_rate' => $gstRate,
            'gst_amount' => $gstAmount,
            'total_amount' => $totalAmount,
            'currency' => 'INR',
            'access_hours' => $accessHours,
            'valid_for' => 'Today until facility closing',
        ];
    }

    /**
     * Create a pending visitor pass and initialize a real Razorpay order on the gym's account.
     */
    public function createPendingPass(Branch $branch, array $data): VisitorPass
    {
        $pricing = $this->getPassPricing($branch);

        if (!$pricing['enabled']) {
            throw new \RuntimeException('One-day visitor passes are currently not available at this branch.');
        }

        $gym = $branch->gym ?? Gym::withoutGlobalScopes()->findOrFail($branch->gym_id);
        $gateway = app(PaymentGatewayResolver::class)->forGym($gym);
        if (!$gateway) {
            throw new PaymentGatewayException('Online payment is not available at this gym. Please pay at the counter.');
        }

        $passCode = VisitorPass::generatePassCode($branch->id);
        $amountPaise = (int) round($pricing['total_amount'] * 100);

        $order = $gateway->createOrder($amountPaise, $passCode, [
            'type' => 'visitor_pass',
            'gym_id' => (string) $branch->gym_id,
            'branch_id' => (string) $branch->id,
            'pass_code' => $passCode,
        ]);

        return VisitorPass::create([
            'gym_id' => $branch->gym_id,
            'branch_id' => $branch->id,
            'pass_code' => $passCode,
            'full_name' => trim($data['full_name']),
            'phone' => trim($data['phone']),
            'email' => !empty($data['email']) ? trim($data['email']) : null,
            'gender' => !empty($data['gender']) ? strtolower(trim($data['gender'])) : null,
            'emergency_contact' => !empty($data['emergency_contact']) ? trim($data['emergency_contact']) : null,
            'base_amount' => $pricing['base_price'],
            'gst_rate' => $pricing['gst_rate'],
            'gst_amount' => $pricing['gst_amount'],
            'total_amount' => $pricing['total_amount'],
            'currency' => 'INR',
            'payment_method' => 'razorpay',
            'payment_status' => 'pending',
            'razorpay_order_id' => $order['id'],
            'valid_on' => now()->toDateString(),
            'notes' => $data['notes'] ?? 'Public QR self-service purchase',
        ]);
    }

    /**
     * Verify checkout signature against the gym's Razorpay secret and confirm pass + attendance.
     */
    public function verifyAndConfirmPayment(
        string $passCode,
        string $orderId,
        string $paymentId,
        string $signature
    ): array {
        return DB::transaction(function () use ($passCode, $orderId, $paymentId, $signature) {
            $pass = VisitorPass::withoutGlobalScopes()
                ->where('pass_code', $passCode)
                ->lockForUpdate()
                ->firstOrFail();

            if (!$pass->razorpay_order_id || !hash_equals((string) $pass->razorpay_order_id, $orderId)) {
                throw new \RuntimeException('Order ID does not match this visitor pass.');
            }

            if ($pass->isPaid()) {
                $pass->load(['branch', 'attendanceLog']);
                return [
                    'success' => true,
                    'already_confirmed' => true,
                    'pass' => $pass,
                    'message' => 'Visitor pass is already active and verified.',
                ];
            }

            if ($pass->created_at && $pass->created_at->lt(now()->subMinutes(30))) {
                throw new \RuntimeException('Order expired, please try again.');
            }

            $gym = Gym::withoutGlobalScopes()->findOrFail($pass->gym_id);
            $gateway = app(PaymentGatewayResolver::class)->forGym($gym);

            if (!$gateway || !$gateway->verifyCheckoutSignature($orderId, $paymentId, $signature)) {
                $pass->update(['payment_status' => 'failed']);
                throw new \RuntimeException('Invalid payment signature. Verification failed.');
            }

            return $this->markPassPaid($pass, $paymentId, $signature);
        });
    }

    /**
     * Authoritative, idempotent pass confirmation + visitor attendance recording.
     */
    public function markPassPaid(VisitorPass $pass, string $paymentId, ?string $signature = null): array
    {
        return DB::transaction(function () use ($pass, $paymentId, $signature) {
            $lockedPass = VisitorPass::withoutGlobalScopes()
                ->where('id', $pass->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPass->isPaid()) {
                $lockedPass->load(['branch', 'attendanceLog']);
                return [
                    'success' => true,
                    'already_confirmed' => true,
                    'pass' => $lockedPass,
                    'message' => 'Visitor pass is already active and verified.',
                ];
            }

            $now = now();
            $expiresAt = now()->endOfDay();

            $lockedPass->update([
                'payment_status' => 'paid',
                'razorpay_payment_id' => $paymentId,
                'razorpay_signature' => $signature,
                'check_in_at' => $now,
                'expires_at' => $expiresAt,
            ]);

            $log = AttendanceLog::create([
                'gym_id' => $lockedPass->gym_id,
                'branch_id' => $lockedPass->branch_id,
                'member_id' => null,
                'person_type' => 'visitor',
                'visitor_pass_id' => $lockedPass->id,
                'check_in_at' => $now,
                'method' => 'qr_scan',
                'qr_reference' => $lockedPass->pass_code,
                'notes' => "Visitor 1-Day Pass: {$lockedPass->full_name}",
            ]);

            $lockedPass->update(['attendance_log_id' => $log->id]);

            AuditLog::withoutGlobalScope('gym')->create([
                'gym_id' => $lockedPass->gym_id,
                'branch_id' => $lockedPass->branch_id,
                'user_id' => null,
                'event' => 'visitor_pass.paid_and_checked_in',
                'payload' => [
                    'pass_code' => $lockedPass->pass_code,
                    'visitor_name' => $lockedPass->full_name,
                    'phone' => $lockedPass->phone,
                    'amount' => $lockedPass->total_amount,
                    'payment_id' => $paymentId,
                    'attendance_log_id' => $log->id,
                ],
            ]);

            $lockedPass->load(['branch', 'attendanceLog']);

            return [
                'success' => true,
                'pass' => $lockedPass,
                'attendance_log' => $log,
                'message' => 'Payment verified successfully. Welcome to the gym!',
            ];
        });
    }

    /**
     * Manual Counter Registration by Front Desk / Receptionist
     */
    public function manualCounterRegister(Branch $branch, User $staff, array $data): VisitorPass
    {
        return DB::transaction(function () use ($branch, $staff, $data) {
            $pricing = $this->getPassPricing($branch);
            $passCode = VisitorPass::generatePassCode($branch->id);

            $method = in_array($data['payment_method'] ?? '', ['cash', 'upi', 'pos_card']) ? $data['payment_method'] : 'cash';
            $now = now();

            $pass = VisitorPass::create([
                'gym_id' => $branch->gym_id,
                'branch_id' => $branch->id,
                'pass_code' => $passCode,
                'full_name' => trim($data['full_name']),
                'phone' => trim($data['phone']),
                'email' => !empty($data['email']) ? trim($data['email']) : null,
                'gender' => !empty($data['gender']) ? strtolower(trim($data['gender'])) : null,
                'emergency_contact' => !empty($data['emergency_contact']) ? trim($data['emergency_contact']) : null,
                'base_amount' => $pricing['base_price'],
                'gst_rate' => $pricing['gst_rate'],
                'gst_amount' => $pricing['gst_amount'],
                'total_amount' => $pricing['total_amount'],
                'currency' => 'INR',
                'payment_method' => $method,
                'payment_status' => 'paid',
                'valid_on' => $now->toDateString(),
                'check_in_at' => $now,
                'expires_at' => $now->copy()->endOfDay(),
                'created_by_user_id' => $staff->id,
                'notes' => $data['notes'] ?? "Front desk manual check-in by {$staff->name}",
            ]);

            // Record attendance immediately
            $log = AttendanceLog::create([
                'gym_id' => $branch->gym_id,
                'branch_id' => $branch->id,
                'member_id' => null,
                'person_type' => 'visitor',
                'visitor_pass_id' => $pass->id,
                'check_in_at' => $now,
                'method' => 'front_desk',
                'qr_reference' => $pass->pass_code,
                'verified_by_user_id' => $staff->id,
                'notes' => "Walk-in Visitor Pass ({$method}): {$pass->full_name}",
            ]);

            $pass->update(['attendance_log_id' => $log->id]);

            AuditLog::withoutGlobalScope('gym')->create([
                'gym_id' => $branch->gym_id,
                'branch_id' => $branch->id,
                'user_id' => $staff->id,
                'event' => 'visitor_pass.counter_registered',
                'payload' => [
                    'pass_code' => $pass->pass_code,
                    'visitor_name' => $pass->full_name,
                    'staff_name' => $staff->name,
                    'amount' => $pass->total_amount,
                    'payment_method' => $method,
                ],
            ]);

            return $pass->load(['branch', 'attendanceLog', 'creator']);
        });
    }

    /**
     * Process Razorpay Webhook Event using verified gym webhook signature.
     */
    public function handleWebhook(array $payload, ?string $signature = null, ?string $rawBody = null): bool
    {
        $event = $payload['event'] ?? '';
        if (!in_array($event, ['payment.captured', 'order.paid'], true)) {
            return false;
        }

        $paymentEntity = $payload['payload']['payment']['entity'] ?? null;
        if (!$paymentEntity) {
            return false;
        }

        $orderId = $paymentEntity['order_id'] ?? null;
        $paymentId = $paymentEntity['id'] ?? null;

        if (!$orderId || !$paymentId) {
            return false;
        }

        $pass = VisitorPass::withoutGlobalScopes()
            ->where('razorpay_order_id', $orderId)
            ->first();

        if (!$pass) {
            return false;
        }

        $gym = Gym::withoutGlobalScopes()->find($pass->gym_id);
        $webhookGateway = $gym ? app(PaymentGatewayResolver::class)->forGymWebhook($gym) : null;
        if (!$webhookGateway || $rawBody === null || !$webhookGateway->verifyWebhookSignature($rawBody, $signature)) {
            throw new PaymentGatewayException('Invalid webhook signature.');
        }

        $this->markPassPaid($pass, $paymentId, null);

        return true;
    }
}
