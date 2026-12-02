<?php

namespace Tests\Feature;

use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\SaasOrder;
use App\Models\SaasPayment;
use App\Models\SaasPlan;
use App\Models\User;
use App\Models\VisitorPass;
use App\Models\WhatsAppLog;
use App\Services\FinanceService;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PaymentSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected SaasPlan $starterPlan;
    protected SaasPlan $growthPlan;
    protected Gym $gymA;
    protected Gym $gymB;
    protected Branch $branchA;
    protected Branch $branchB;
    protected User $ownerA;
    protected User $ownerB;
    protected User $managerA;
    protected User $memberUserA;
    protected Member $memberA;
    protected MembershipPlan $planA;
    protected GymQrCode $qrA;

    protected string $platformKey = 'rzp_test_platformdummy1';
    protected string $platformSecret = 'platform_test_secret_123';
    protected string $platformWebhookSecret = 'platform_wh_secret_123';

    protected string $gymAKey = 'rzp_test_gymadummy1';
    protected string $gymASecret = 'gyma_super_secret_456';
    protected string $gymAWebhookSecret = 'gyma_wh_secret_456';

    protected string $gymBKey = 'rzp_test_gymbdummy1';
    protected string $gymBSecret = 'gymb_super_secret_789';
    protected string $gymBWebhookSecret = 'gymb_wh_secret_789';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.payments.fake' => false,
            'services.razorpay.key_id' => $this->platformKey,
            'services.razorpay.key_secret' => $this->platformSecret,
            'services.razorpay.webhook_secret' => $this->platformWebhookSecret,
            'services.whatsapp.verify_token' => 'wa_verify_token_abc',
            'services.whatsapp.app_secret' => 'wa_app_secret_xyz',
            'services.whatsapp.token' => 'wa_bearer_secret',
            'services.whatsapp.phone_number_id' => '1234567890',
        ]);

        $this->starterPlan = SaasPlan::create([
            'name' => 'Starter',
            'code' => 'starter',
            'price' => 999.00,
            'interval' => 'month',
            'branch_limit' => 1,
            'member_limit' => 250,
            'features' => ['Core'],
            'is_active' => true,
        ]);

        $this->growthPlan = SaasPlan::create([
            'name' => 'Growth',
            'code' => 'growth',
            'price' => 2499.00,
            'interval' => 'year',
            'branch_limit' => 5,
            'member_limit' => 1000,
            'features' => ['All'],
            'is_active' => true,
        ]);

        $this->gymA = Gym::create([
            'name' => 'Alpha Gym',
            'slug' => 'alpha-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'saas_plan_id' => $this->starterPlan->id,
            'subscription_expires_at' => now()->addDays(10),
            'razorpay_key_id' => $this->gymAKey,
            'razorpay_key_secret' => $this->gymASecret,
            'razorpay_webhook_secret' => $this->gymAWebhookSecret,
            'online_payments_enabled' => true,
            'modules' => ['attendance', 'finance', 'pt_trainers', 'leads_crm', 'pos_inventory', 'whatsapp'],
        ]);

        $this->gymB = Gym::create([
            'name' => 'Beta Gym',
            'slug' => 'beta-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'saas_plan_id' => $this->starterPlan->id,
            'subscription_expires_at' => now()->addDays(10),
            'razorpay_key_id' => $this->gymBKey,
            'razorpay_key_secret' => $this->gymBSecret,
            'razorpay_webhook_secret' => $this->gymBWebhookSecret,
            'online_payments_enabled' => true,
            'modules' => ['attendance', 'finance'],
        ]);

        CurrentGym::run($this->gymA, function () {
            $this->branchA = Branch::create([
                'gym_id' => $this->gymA->id,
                'name' => 'Alpha Main',
                'code' => 'AL-01',
                'is_primary' => true,
                'is_active' => true,
                'visitor_pass_enabled' => true,
                'one_day_pass_price' => 200,
                'one_day_pass_gst_rate' => 18,
            ]);

            $this->ownerA = User::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Alpha Owner',
                'email' => 'owner@alpha.test',
                'phone' => '9800100001',
                'password' => bcrypt('secret123'),
                'role' => 'gym_owner',
                'is_active' => true,
            ]);

            $this->managerA = User::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Alpha Manager',
                'email' => 'manager@alpha.test',
                'phone' => '9800100002',
                'password' => bcrypt('secret123'),
                'role' => 'branch_manager',
                'is_active' => true,
            ]);

            $this->planA = MembershipPlan::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'name' => 'Quarterly Gold',
                'price' => 4000,
                'duration_days' => 90,
                'category' => 'quarterly',
                'is_active' => true,
            ]);

            $this->memberA = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'MEM-A1',
                'first_name' => 'Rohan',
                'last_name' => 'Kulkarni',
                'phone' => '9811100011',
                'email' => 'rohan@alpha.test',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);

            $this->memberUserA = User::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Rohan Kulkarni',
                'email' => 'rohan@alpha.test',
                'phone' => '9811100011',
                'password' => bcrypt('secret123'),
                'role' => 'member',
                'is_active' => true,
            ]);

            $this->qrA = GymQrCode::createUnique($this->gymA->id, $this->branchA->id, $this->ownerA->id);
        });

        CurrentGym::run($this->gymB, function () {
            $this->branchB = Branch::create([
                'gym_id' => $this->gymB->id,
                'name' => 'Beta Main',
                'code' => 'BT-01',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->ownerB = User::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'name' => 'Beta Owner',
                'email' => 'owner@beta.test',
                'phone' => '9800200001',
                'password' => bcrypt('secret123'),
                'role' => 'gym_owner',
                'is_active' => true,
            ]);
        });
    }

    protected function sig(string $orderId, string $paymentId, string $secret): string
    {
        return hash_hmac('sha256', "{$orderId}|{$paymentId}", $secret);
    }

    public function test_01_billing_verify_rejects_missing_or_wrong_signature_and_cross_gym_order(): void
    {
        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'order_saas_A1',
                'amount' => 2499000,
                'currency' => 'INR',
            ], 200),
        ]);

        $originalExpiry = $this->gymA->subscription_expires_at->toDateTimeString();

        $orderRes = $this->actingAs($this->ownerA)->postJson('/api/billing/order', [
            'plan_id' => $this->growthPlan->id,
            'interval' => 'year',
        ])->assertStatus(200);

        $orderId = $orderRes->json('razorpay_order_id');

        // Missing signature -> 422
        $this->actingAs($this->ownerA)->postJson('/api/billing/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => 'pay_fake_001',
        ])->assertStatus(422);

        $this->assertEquals($originalExpiry, $this->gymA->fresh()->subscription_expires_at->toDateTimeString());

        // Wrong signature -> 422
        $this->actingAs($this->ownerA)->postJson('/api/billing/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => 'pay_fake_002',
            'razorpay_signature' => 'bad_signature',
        ])->assertStatus(422);

        $this->assertEquals($originalExpiry, $this->gymA->fresh()->subscription_expires_at->toDateTimeString());

        // Cross-gym order id -> 404
        $this->actingAs($this->ownerB)->postJson('/api/billing/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => 'pay_cross_001',
            'razorpay_signature' => $this->sig($orderId, 'pay_cross_001', $this->platformSecret),
        ])->assertStatus(404);

        // Valid signature succeeds, replay is idempotent (1 payment, 1 extension)
        $payId = 'pay_valid_saas_1';
        $validSig = $this->sig($orderId, $payId, $this->platformSecret);

        $this->actingAs($this->ownerA)->postJson('/api/billing/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => $payId,
            'razorpay_signature' => $validSig,
        ])->assertStatus(200);

        $firstExpiry = $this->gymA->fresh()->subscription_expires_at->toDateTimeString();
        $this->assertEquals($this->growthPlan->id, $this->gymA->fresh()->saas_plan_id);
        $this->assertNotEquals($originalExpiry, $firstExpiry);

        $this->actingAs($this->ownerA)->postJson('/api/billing/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => $payId,
            'razorpay_signature' => $validSig,
        ])->assertStatus(200);

        $this->assertEquals($firstExpiry, $this->gymA->fresh()->subscription_expires_at->toDateTimeString());
        $this->assertEquals(1, SaasPayment::withoutGlobalScopes()->where('razorpay_payment_id', $payId)->count());
    }

    public function test_02_platform_webhook_requires_signature_and_sets_plan_idempotently(): void
    {
        $order = SaasOrder::create([
            'gym_id' => $this->gymA->id,
            'saas_plan_id' => $this->growthPlan->id,
            'razorpay_order_id' => 'order_wh_saas_1',
            'amount' => 2499.00,
            'currency' => 'INR',
            'interval' => 'year',
            'status' => 'created',
            'receipt' => 'SAAS-WH-1',
        ]);

        $payload = json_encode([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_wh_saas_1',
                        'order_id' => $order->razorpay_order_id,
                        'amount' => 249900,
                        'notes' => [
                            'type' => 'saas',
                            'gym_id' => (string) $this->gymA->id,
                            'saas_order_id' => (string) $order->id,
                        ],
                    ],
                ],
            ],
        ]);

        // Unsigned legacy /api/billing/webhook -> 401
        $this->call('POST', '/api/billing/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json'], $payload)
            ->assertStatus(401);

        // Wrongly signed -> 401
        $this->call('POST', '/api/webhooks/razorpay/platform', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_RAZORPAY_SIGNATURE' => 'wrong_sig',
        ], $payload)->assertStatus(401);

        $this->assertEquals($this->starterPlan->id, $this->gymA->fresh()->saas_plan_id);

        // Valid signature extends once and updates saas_plan_id
        $validSig = hash_hmac('sha256', $payload, $this->platformWebhookSecret);
        $this->call('POST', '/api/webhooks/razorpay/platform', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_RAZORPAY_SIGNATURE' => $validSig,
        ], $payload)->assertStatus(200);

        $gymFresh = $this->gymA->fresh();
        $this->assertEquals($this->growthPlan->id, $gymFresh->saas_plan_id);
        $expiryAfterFirst = $gymFresh->subscription_expires_at->toDateTimeString();

        // Duplicate webhook returns 200 idempotently without double-extending
        $this->call('POST', '/api/billing/webhook', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_RAZORPAY_SIGNATURE' => $validSig,
        ], $payload)->assertStatus(200);

        $this->assertEquals($expiryAfterFirst, $this->gymA->fresh()->subscription_expires_at->toDateTimeString());
        $this->assertEquals(1, SaasPayment::withoutGlobalScopes()->where('razorpay_payment_id', 'pay_wh_saas_1')->count());
    }

    public function test_03_visitor_pass_requires_gym_keys_and_valid_signature_and_blocks_expired_orders(): void
    {
        // Gym without keys -> 422 online_pay_off
        $this->gymA->update(['online_payments_enabled' => false]);
        $this->postJson('/api/self-check-in/visitor-order', [
            'token' => $this->qrA->token,
            'full_name' => 'No Key Visitor',
            'phone' => '9876543210',
        ])->assertStatus(422)->assertJsonPath('code', 'online_pay_off');

        // Re-enable Gym A keys
        $this->gymA->update(['online_payments_enabled' => true]);

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'order_vis_123',
                'amount' => 23600,
                'currency' => 'INR',
            ], 200),
        ]);

        $orderRes = $this->postJson('/api/self-check-in/visitor-order', [
            'token' => $this->qrA->token,
            'full_name' => 'Verified Visitor',
            'phone' => '9876543211',
        ])->assertStatus(201);

        $this->assertEquals($this->gymAKey, $orderRes->json('razorpay_key_id'));
        $passCode = $orderRes->json('pass_code');

        // Missing signature -> 422, pass stays pending, no attendance
        $this->postJson('/api/self-check-in/visitor-verify-payment', [
            'pass_code' => $passCode,
            'razorpay_order_id' => 'order_vis_123',
            'razorpay_payment_id' => 'pay_fake_vis',
        ])->assertStatus(422);

        $this->assertEquals('pending', VisitorPass::withoutGlobalScopes()->where('pass_code', $passCode)->first()->payment_status);
        $this->assertEquals(0, AttendanceLog::withoutGlobalScopes()->count());

        // Signed with PLATFORM secret instead of GYM secret -> 422!
        $this->postJson('/api/self-check-in/visitor-verify-payment', [
            'pass_code' => $passCode,
            'razorpay_order_id' => 'order_vis_123',
            'razorpay_payment_id' => 'pay_fake_vis_2',
            'razorpay_signature' => $this->sig('order_vis_123', 'pay_fake_vis_2', $this->platformSecret),
        ])->assertStatus(422);

        // Stale pending pass (>30 min) rejected
        $pass = VisitorPass::withoutGlobalScopes()->where('pass_code', $passCode)->first();
        VisitorPass::withoutGlobalScopes()->where('id', $pass->id)->update(['created_at' => now()->subMinutes(35)]);

        $validSig = $this->sig('order_vis_123', 'pay_valid_vis', $this->gymASecret);
        $this->postJson('/api/self-check-in/visitor-verify-payment', [
            'pass_code' => $passCode,
            'razorpay_order_id' => 'order_vis_123',
            'razorpay_payment_id' => 'pay_valid_vis',
            'razorpay_signature' => $validSig,
        ])->assertStatus(422);

        // Fresh pending pass with valid gym signature succeeds and replay stays idempotent
        VisitorPass::withoutGlobalScopes()->where('id', $pass->id)->update(['created_at' => now(), 'payment_status' => 'pending']);

        $this->postJson('/api/self-check-in/visitor-verify-payment', [
            'pass_code' => $passCode,
            'razorpay_order_id' => 'order_vis_123',
            'razorpay_payment_id' => 'pay_valid_vis',
            'razorpay_signature' => $validSig,
        ])->assertStatus(200);

        $this->assertEquals('paid', $pass->fresh()->payment_status);
        $this->assertEquals(1, AttendanceLog::withoutGlobalScopes()->count());

        // Replay -> 200, still 1 attendance
        $this->postJson('/api/self-check-in/visitor-verify-payment', [
            'pass_code' => $passCode,
            'razorpay_order_id' => 'order_vis_123',
            'razorpay_payment_id' => 'pay_valid_vis',
            'razorpay_signature' => $validSig,
        ])->assertStatus(200)->assertJsonPath('already_confirmed', true);

        $this->assertEquals(1, AttendanceLog::withoutGlobalScopes()->count());
    }

    public function test_04_member_dues_verifies_gym_signature_and_uses_server_order_amount(): void
    {
        $this->actingAs($this->ownerA)->postJson('/api/memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $invoice = Invoice::withoutGlobalScopes()->where('member_id', $this->memberA->id)->firstOrFail();

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'order_inv_123',
                'amount' => 200000,
                'currency' => 'INR',
            ], 200),
        ]);

        $orderRes = $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/create-order", [
            'amount' => 2000.00,
        ])->assertStatus(200);

        $this->assertEquals($this->gymAKey, $orderRes->json('razorpay_key_id'));
        $this->assertEquals(200000, $orderRes->json('amount_paise'));

        // Made-up payment without signature -> 422
        $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/verify-payment", [
            'razorpay_order_id' => 'order_inv_123',
            'razorpay_payment_id' => 'pay_made_up_999',
        ])->assertStatus(422);

        $this->assertEquals(3000.00, (float) $invoice->fresh()->balance_due);

        // Tampered request amount (1 rupee) MUST be ignored: server uses stored online_order_amount (2000)
        $payId = 'pay_inv_real_1';
        $sig = $this->sig('order_inv_123', $payId, $this->gymASecret);

        $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/verify-payment", [
            'amount' => 1.00,
            'razorpay_order_id' => 'order_inv_123',
            'razorpay_payment_id' => $payId,
            'razorpay_signature' => $sig,
        ])->assertStatus(200);

        $this->assertEquals(1000.00, (float) $invoice->fresh()->balance_due);

        // Replay with same payment id -> idempotent (still 1000 due, only 1 online payment)
        $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/verify-payment", [
            'razorpay_order_id' => 'order_inv_123',
            'razorpay_payment_id' => $payId,
            'razorpay_signature' => $sig,
        ])->assertStatus(200);

        $this->assertEquals(1000.00, (float) $invoice->fresh()->balance_due);
        $this->assertEquals(1, Payment::withoutGlobalScopes()->where('reference_id', $payId)->count());
    }

    public function test_05_gym_webhook_rejects_wrong_slug_or_cross_gym_order(): void
    {
        $this->actingAs($this->ownerA)->postJson('/api/memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $invoice = Invoice::withoutGlobalScopes()->where('member_id', $this->memberA->id)->firstOrFail();
        $invoice->update([
            'razorpay_order_id' => 'order_gym_a_inv_9',
            'online_order_amount' => 1500.00,
            'online_order_created_at' => now(),
        ]);

        $payload = json_encode([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_cross_gym_wh',
                        'order_id' => 'order_gym_a_inv_9',
                        'amount' => 150000,
                        'notes' => [
                            'type' => 'invoice',
                            'gym_id' => (string) $this->gymA->id,
                            'invoice_id' => (string) $invoice->id,
                        ],
                    ],
                ],
            ],
        ]);

        // Signed with Gym B webhook secret sent to Gym B slug carrying Gym A invoice order -> must NOT modify Gym A invoice
        $betaSig = hash_hmac('sha256', $payload, $this->gymBWebhookSecret);
        $this->call('POST', '/api/webhooks/razorpay/gym/beta-gym', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_RAZORPAY_SIGNATURE' => $betaSig,
        ], $payload)->assertStatus(200);

        $this->assertEquals(3000.00, (float) $invoice->fresh()->balance_due);
    }

    public function test_06_gym_secrets_are_never_leaked_in_me_settings_or_online_payment_settings(): void
    {
        $meContent = $this->actingAs($this->ownerA)->getJson('/api/me')->getContent();
        $settingsContent = $this->actingAs($this->ownerA)->getJson('/api/settings')->getContent();
        $onlineSettingsRes = $this->actingAs($this->ownerA)->getJson('/api/settings/online-payments')->assertStatus(200);
        $onlineSettingsContent = $onlineSettingsRes->getContent();
        $memberMeContent = $this->actingAs($this->memberUserA)->getJson('/api/me')->getContent();

        foreach ([$meContent, $settingsContent, $onlineSettingsContent, $memberMeContent] as $blob) {
            $this->assertStringNotContainsString($this->gymASecret, $blob);
            $this->assertStringNotContainsString($this->gymAWebhookSecret, $blob);
        }

        $this->assertStringNotContainsString($this->gymAKey, $meContent);
        $this->assertStringNotContainsString($this->gymAKey, $settingsContent);
        $this->assertSame('rzp_test_••••mmy1', $onlineSettingsRes->json('key_id_masked'));
    }

    public function test_07_fake_mode_impossible_in_production_and_whatsapp_webhook_requires_auth(): void
    {
        // Even with PAYMENTS_FAKE=true and no keys, production environment refuses fake orders
        $this->gymA->update(['online_payments_enabled' => false, 'razorpay_key_id' => null, 'razorpay_key_secret' => null]);
        config([
            'services.payments.fake' => true,
            'services.razorpay.key_id' => null,
            'services.razorpay.key_secret' => null,
        ]);

        $origDetect = $this->app['env'];
        $this->app->detectEnvironment(fn () => 'production');
        try {
            $this->actingAs($this->ownerA)->postJson('/api/billing/order', [
                'plan_id' => $this->growthPlan->id,
                'interval' => 'month',
            ])->assertStatus(503)->assertJsonPath('code', 'online_pay_off');

            $this->postJson('/api/self-check-in/visitor-order', [
                'token' => $this->qrA->token,
                'full_name' => 'Prod Visitor',
                'phone' => '9812345678',
            ])->assertStatus(422)->assertJsonPath('code', 'online_pay_off');
        } finally {
            $this->app->detectEnvironment(fn () => $origDetect);
        }

        // WhatsApp GET wrong token -> 403; right token -> challenge; POST unsigned -> 401
        $this->get('/api/whatsapp/webhook?hub_mode=subscribe&hub_verify_token=wrong&hub_challenge=CHAL123')
            ->assertStatus(403);

        $this->get('/api/whatsapp/webhook?hub_mode=subscribe&hub_verify_token=wa_verify_token_abc&hub_challenge=CHAL123')
            ->assertStatus(200)
            ->assertSee('CHAL123');

        $log = WhatsAppLog::withoutGlobalScopes()->create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'recipient_phone' => '919811100011',
            'recipient_name' => 'Rohan Kulkarni',
            'category' => 'welcome',
            'message_body' => 'Welcome!',
            'status' => 'sent',
            'provider_message_id' => 'wamid.123',
        ]);

        $waBody = json_encode([
            'entry' => [['changes' => [['value' => ['statuses' => [['id' => 'wamid.123', 'status' => 'delivered']]]]]]],
        ]);
        $this->call('POST', '/api/whatsapp/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json'], $waBody)
            ->assertStatus(401);

        $waSig = 'sha256=' . hash_hmac('sha256', $waBody, 'wa_app_secret_xyz');
        $this->call('POST', '/api/whatsapp/webhook', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $waSig,
        ], $waBody)->assertStatus(200);

        $this->assertEquals('delivered', $log->fresh()->status);
    }

    public function test_08_online_payment_settings_validation_and_dues_excess_handling(): void
    {
        // Reject invalid key prefix
        $this->actingAs($this->ownerA)->putJson('/api/settings/online-payments', [
            'razorpay_key_id' => 'invalid_key_prefix',
        ])->assertStatus(422);

        // Manager cannot configure owner-only online payment keys
        $this->actingAs($this->managerA)->putJson('/api/settings/online-payments', [
            'razorpay_key_id' => 'rzp_test_mgr1234',
        ])->assertStatus(403);

        // Saving empty secrets keeps existing encrypted secrets intact
        $this->actingAs($this->ownerA)->putJson('/api/settings/online-payments', [
            'razorpay_key_id' => '',
            'razorpay_key_secret' => '',
            'razorpay_webhook_secret' => '',
            'online_payments_enabled' => true,
        ])->assertStatus(200)->assertJsonPath('has_secret', true);

        // Test connection endpoint creates a 1 INR test order without charging
        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::sequence()
                ->push(['id' => 'order_conn_test_1', 'amount' => 100], 200)
                ->push(['id' => 'order_excess_1', 'amount' => 300000], 200),
        ]);
        $this->actingAs($this->ownerA)->postJson('/api/settings/online-payments/test')
            ->assertStatus(200)
            ->assertJsonPath('ok', true);

        // Excess payment guard when counter settles part of balance while online order is open
        $this->actingAs($this->ownerA)->postJson('/api/memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $invoice = Invoice::withoutGlobalScopes()->where('member_id', $this->memberA->id)->firstOrFail();

        $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/create-order", [
            'amount' => 3000.00,
        ])->assertStatus(200)->assertJsonPath('order_id', 'order_excess_1');

        // Counter collects 2000 meanwhile, leaving 1000 balance
        $this->actingAs($this->ownerA)->postJson("/api/pending-payments/{$invoice->id}/collect", [
            'amount' => 2000.00,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $payId = 'pay_excess_online_1';
        $sig = $this->sig('order_excess_1', $payId, $this->gymASecret);
        $verifyRes = $this->actingAs($this->memberUserA)->postJson("/api/member-portal/invoices/{$invoice->id}/verify-payment", [
            'razorpay_order_id' => 'order_excess_1',
            'razorpay_payment_id' => $payId,
            'razorpay_signature' => $sig,
        ]);
        $this->assertSame(200, $verifyRes->status(), $verifyRes->getContent());

        $onlinePayment = Payment::withoutGlobalScopes()->where('reference_id', $payId)->firstOrFail();
        $this->assertEquals(1000.00, (float) $onlinePayment->amount);
        $this->assertStringContainsString('Excess ₹2000.00 paid online, refund or adjust', $onlinePayment->notes);
        $this->assertTrue(ActionItem::withoutGlobalScopes()->where('reference_id', $invoice->id)->where('type', 'online_overpayment')->exists());
    }
}
