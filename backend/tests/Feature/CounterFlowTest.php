<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\User;
use App\Services\MembershipSaleService;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CounterFlowTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branch;
    private User $owner;
    private User $manager;
    private User $frontDesk;
    private MembershipPlan $plan;
    private Member $member;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->gym = Gym::create([
            'name' => 'Akhada One',
            'legal_name' => 'Akhada One Fitness Pvt Ltd',
            'slug' => 'akhada-one',
            'phone' => '9822001122',
            'email' => 'owner@akhada.test',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance', 'pt_trainers'],
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Main Branch',
                'code' => 'MAIN',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->owner = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Gym Owner',
                'email' => 'owner@test.local',
                'password' => bcrypt('secret123'),
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);

            $this->manager = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Branch Manager',
                'email' => 'manager@test.local',
                'password' => bcrypt('secret123'),
                'role' => User::ROLE_BRANCH_MANAGER,
                'is_active' => true,
            ]);

            $this->frontDesk = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Front Desk',
                'email' => 'desk@test.local',
                'password' => bcrypt('secret123'),
                'role' => User::ROLE_FRONT_DESK,
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'name' => 'Monthly Unlimited',
                'duration_days' => 30,
                'price' => 1500,
                'is_active' => true,
            ]);

            $this->member = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-0012',
                'first_name' => 'Rohan',
                'last_name' => 'Patil',
                'phone' => '9876543210',
                'email' => 'rohan@member.test',
                'address' => '123 Secret Street, Pune',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);

            Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-0099',
                'first_name' => 'OtherMember',
                'last_name' => 'Hidden',
                'phone' => '9999988888',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });
    }

    public function test_upi_settings_validation_and_owner_only_access(): void
    {
        Sanctum::actingAs($this->frontDesk);
        $this->putJson('/api/settings', [
            'settings' => ['upi_id' => 'akhada@okaxis'],
        ])->assertStatus(403);

        Sanctum::actingAs($this->manager);
        $this->putJson('/api/settings', [
            'settings' => ['upi_id' => 'akhada@okaxis'],
        ])->assertStatus(403);

        Sanctum::actingAs($this->owner);

        // Invalid UPI IDs rejected
        $this->putJson('/api/settings', [
            'settings' => ['upi_id' => 'not-a-upi-id'],
        ])->assertStatus(422)->assertJsonValidationErrors(['settings.upi_id']);

        $this->putJson('/api/settings', [
            'settings' => ['upi_id' => 'a@okaxis'], // handle before @ < 2 chars
        ])->assertStatus(422)->assertJsonValidationErrors(['settings.upi_id']);

        $this->putJson('/api/settings', [
            'settings' => ['upi_id' => 'valid@123'], // bank part starts with digit
        ])->assertStatus(422)->assertJsonValidationErrors(['settings.upi_id']);

        // Valid UPI and receipt settings accepted and returned
        $this->putJson('/api/settings', [
            'settings' => [
                'upi_id' => 'akhada.gym@okicici',
                'upi_payee_name' => 'Akhada One Gym',
                'receipt_footer' => 'Thank you, see you tomorrow!',
                'receipt_language' => 'mr',
            ],
        ])->assertOk()
            ->assertJsonPath('gym.settings.upi_id', 'akhada.gym@okicici')
            ->assertJsonPath('gym.settings.upi_payee_name', 'Akhada One Gym')
            ->assertJsonPath('gym.settings.receipt_footer', 'Thank you, see you tomorrow!')
            ->assertJsonPath('gym.settings.receipt_language', 'mr');

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('settings.upi_id', 'akhada.gym@okicici')
            ->assertJsonPath('settings.receipt_language', 'mr');
    }

    public function test_signed_receipt_url_works_hides_pii_and_rejects_unsigned_or_expired(): void
    {
        Sanctum::actingAs($this->owner);
        $this->putJson('/api/settings', [
            'settings' => [
                'gst_enabled' => false,
                'receipt_footer' => 'Stay strong!',
                'receipt_language' => 'hi',
            ],
        ])->assertOk();

        $sale = app(MembershipSaleService::class)->sell([
            'member' => $this->member,
            'plan' => $this->plan,
            'actor' => $this->frontDesk,
            'branch_id' => $this->branch->id,
            'paid_amount' => 1000,
            'payment_method' => 'upi',
            'client_uuid' => (string) Str::uuid(),
        ]);

        $payment = $sale->payment;
        $linkRes = $this->getJson("/api/receipts/{$payment->id}/link")->assertOk();
        $signedPath = $linkRes->json('signed_api_path');

        // Unsigned request fails 403 (as guest)
        $this->app['auth']->forgetGuards();
        CurrentGym::clear();

        $this->getJson("/api/receipts/{$payment->id}")->assertStatus(403);
        $this->getJson($signedPath . 'tampered')->assertStatus(403);

        // Expired signed URL returns 403
        $expiredUrl = URL::temporarySignedRoute(
            'receipts.show',
            now()->subMinute(),
            ['payment' => $payment->id],
            false
        );
        $this->getJson($expiredUrl)->assertStatus(403);

        // Valid signed URL returns public minimal payload without PII or GST
        $res = $this->getJson($signedPath)->assertOk();
        $res->assertJsonPath('gym.name', 'Akhada One')
            ->assertJsonPath('gym.phone', '9822001122')
            ->assertJsonPath('receipt_number', $payment->receipt_number)
            ->assertJsonPath('amount', 1000)
            ->assertJsonPath('payment_method', 'upi')
            ->assertJsonPath('member.first_name', 'Rohan')
            ->assertJsonPath('member.code', 'MEM-0012')
            ->assertJsonPath('plan.name', 'Monthly Unlimited')
            ->assertJsonPath('remaining_due', 500)
            ->assertJsonPath('footer', 'Stay strong!')
            ->assertJsonPath('language', 'hi')
            ->assertJsonMissingPath('gst')
            ->assertJsonMissingPath('member.phone')
            ->assertJsonMissingPath('member.address')
            ->assertJsonMissingPath('member.email')
            ->assertJsonMissingPath('member.last_name');

        $raw = $res->getContent();
        $this->assertStringNotContainsString('9876543210', $raw);
        $this->assertStringNotContainsString('123 Secret Street', $raw);
        $this->assertStringNotContainsString('OtherMember', $raw);
        $this->assertStringNotContainsString('MEM-0099', $raw);
    }

    public function test_signed_receipt_includes_gst_lines_only_when_gst_enabled(): void
    {
        $this->gym->settings = [
            'gst_enabled' => true,
            'gst_rate' => 18,
            'gst_inclusive' => true,
            'gstin' => '27ABCDE1234F1Z5',
            'sac_code' => '999723',
        ];
        $this->gym->save();

        $sale = CurrentGym::run($this->gym, fn () => app(MembershipSaleService::class)->sell([
            'member' => $this->member,
            'plan' => $this->plan,
            'actor' => $this->owner,
            'branch_id' => $this->branch->id,
            'paid_amount' => 1500,
            'payment_method' => 'cash',
            'client_uuid' => (string) Str::uuid(),
        ]));

        $signedUrl = URL::temporarySignedRoute(
            'receipts.show',
            now()->addDays(180),
            ['payment' => $sale->payment->id],
            false
        );

        CurrentGym::clear();
        $res = $this->getJson($signedUrl)->assertOk();
        $res->assertJsonPath('gst.gstin', '27ABCDE1234F1Z5')
            ->assertJsonPath('gst.sac_code', '999723')
            ->assertJsonPath('gst.tax_rate', 18);
        $this->assertGreaterThan(0, $res->json('gst.tax_amount'));
    }

    public function test_collect_updates_next_due_date_on_invoice(): void
    {
        $sale = CurrentGym::run($this->gym, fn () => app(MembershipSaleService::class)->sell([
            'member' => $this->member,
            'plan' => $this->plan,
            'actor' => $this->frontDesk,
            'branch_id' => $this->branch->id,
            'paid_amount' => 500,
            'payment_method' => 'cash',
            'due_date' => now()->addDays(2)->toDateString(),
            'client_uuid' => (string) Str::uuid(),
        ]));

        $newDueDate = now()->addDays(10)->toDateString();

        Sanctum::actingAs($this->frontDesk);
        $this->postJson("/api/pending-payments/{$sale->invoice->id}/collect", [
            'amount' => 500,
            'payment_method' => 'upi',
            'next_due_date' => $newDueDate,
            'client_uuid' => (string) Str::uuid(),
        ])->assertStatus(201)
            ->assertJsonPath('invoice.balance_due', '500.00');

        $this->assertSame($newDueDate, $sale->invoice->fresh()->due_date->toDateString());
    }

    public function test_void_permissions_10_minute_window_and_never_deletes(): void
    {
        $sale = CurrentGym::run($this->gym, fn () => app(MembershipSaleService::class)->sell([
            'member' => $this->member,
            'plan' => $this->plan,
            'actor' => $this->frontDesk,
            'branch_id' => $this->branch->id,
            'paid_amount' => 1500,
            'payment_method' => 'cash',
            'client_uuid' => (string) Str::uuid(),
        ]));
        $paymentId = $sale->payment->id;

        // Within 10 minutes: collector (front_desk) can void
        Sanctum::actingAs($this->frontDesk);
        $this->postJson("/api/payments/{$paymentId}/void", [
            'reason' => 'Wrong amount tapped',
        ])->assertStatus(201)
            ->assertJsonPath('refund.type', 'refund')
            ->assertJsonPath('refund.amount', '1500.00');

        // Original and reversal both still exist in DB
        $this->assertDatabaseHas('payments', ['id' => $paymentId, 'type' => 'payment']);
        $this->assertDatabaseHas('payments', ['refund_payment_id' => $paymentId, 'type' => 'refund']);
        $this->assertTrue(
            AuditLog::where('gym_id', $this->gym->id)->where('event', 'payment.voided')->exists()
        );

        // Fresh sale by front desk, then travel 11 minutes
        $sale2 = CurrentGym::run($this->gym, fn () => app(MembershipSaleService::class)->sell([
            'member' => $this->member,
            'plan' => $this->plan,
            'actor' => $this->frontDesk,
            'branch_id' => $this->branch->id,
            'paid_amount' => 1500,
            'payment_method' => 'upi',
            'client_uuid' => (string) Str::uuid(),
            'force' => true,
        ]));
        $payment2Id = $sale2->payment->id;

        $this->travel(11)->minutes();

        // After 10 minutes, same front_desk staff gets 403
        Sanctum::actingAs($this->frontDesk);
        $this->postJson("/api/payments/{$payment2Id}/void", [
            'reason' => 'Late correction',
        ])->assertStatus(403);

        // Manager (payments.refund) can still void or refund
        Sanctum::actingAs($this->manager);
        $this->postJson("/api/payments/{$payment2Id}/void", [
            'reason' => 'Manager approved correction',
        ])->assertStatus(201)
            ->assertJsonPath('refund.type', 'refund');

        $this->assertDatabaseCount('payments', 4);
    }

    public function test_same_client_uuid_is_idempotent_on_renew_and_collect(): void
    {
        Sanctum::actingAs($this->frontDesk);

        // 1. Renew idempotency
        $renewUuid = (string) Str::uuid();
        $firstRenew = $this->postJson('/api/member-memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 1000,
            'payment_method' => 'upi',
            'client_uuid' => $renewUuid,
        ])->assertStatus(201);

        $secondRenew = $this->postJson('/api/member-memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 1000,
            'payment_method' => 'upi',
            'client_uuid' => $renewUuid,
        ])->assertStatus(200);

        $this->assertSame($firstRenew->json('payment.id'), $secondRenew->json('payment.id'));
        $this->assertSame(1, Payment::where('client_uuid', $renewUuid)->count());

        // 2. Collect idempotency
        $invoiceId = $firstRenew->json('invoice.id');
        $collectUuid = (string) Str::uuid();

        $firstCollect = $this->postJson("/api/pending-payments/{$invoiceId}/collect", [
            'amount' => 500,
            'payment_method' => 'cash',
            'client_uuid' => $collectUuid,
        ])->assertStatus(201);

        $secondCollect = $this->postJson("/api/pending-payments/{$invoiceId}/collect", [
            'amount' => 500,
            'payment_method' => 'cash',
            'client_uuid' => $collectUuid,
        ])->assertStatus(201);

        $this->assertSame($firstCollect->json('payment.id'), $secondCollect->json('payment.id'));
        $this->assertSame(1, Payment::where('client_uuid', $collectUuid)->count());
        $this->assertSame('0.00', (string) Invoice::findOrFail($invoiceId)->balance_due);
    }
}
