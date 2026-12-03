<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberLedger;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\User;
use App\Services\FinanceService;
use App\Services\NumberSequence;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class SaleEngineTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gymA;
    protected Gym $gymB;
    protected Branch $branchA;
    protected Branch $branchB;
    protected User $ownerA;
    protected User $ownerB;
    protected User $managerA;
    protected User $frontDeskA;
    protected MembershipPlan $planA; // price 4000, duration 30 days
    protected MembershipPlan $planB;
    protected Member $memberA;
    protected Member $memberB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gymA = Gym::create([
            'name' => 'Alpha Power Gym',
            'slug' => 'alpha-power',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['attendance', 'finance', 'leads_crm'],
        ]);

        $this->gymB = Gym::create([
            'name' => 'Beta Iron Gym',
            'slug' => 'beta-iron',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['attendance', 'finance', 'leads_crm'],
        ]);

        CurrentGym::run($this->gymA, function () {
            $this->branchA = Branch::create([
                'gym_id' => $this->gymA->id,
                'name' => 'Alpha Main',
                'code' => 'ALP',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->ownerA = $this->makeUser($this->gymA->id, $this->branchA->id, 'Owner A', 'owner@a.test', '9800000001', 'gym_owner');
            $this->managerA = $this->makeUser($this->gymA->id, $this->branchA->id, 'Manager A', 'manager@a.test', '9800000002', 'branch_manager');
            $this->frontDeskA = $this->makeUser($this->gymA->id, $this->branchA->id, 'FrontDesk A', 'front@a.test', '9800000003', 'front_desk');

            $this->planA = MembershipPlan::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'name' => 'Power 30',
                'price' => 4000.00,
                'duration_days' => 30,
                'category' => 'monthly',
                'is_active' => true,
            ]);

            $this->memberA = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'MEM-0001',
                'first_name' => 'Rohan',
                'last_name' => 'Kulkarni',
                'phone' => '9876500001',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });

        CurrentGym::run($this->gymB, function () {
            $this->branchB = Branch::create([
                'gym_id' => $this->gymB->id,
                'name' => 'Beta Main',
                'code' => 'BET',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->ownerB = $this->makeUser($this->gymB->id, $this->branchB->id, 'Owner B', 'owner@b.test', '9800000099', 'gym_owner');

            $this->planB = MembershipPlan::create([
                'gym_id' => $this->gymB->id,
                'branch_id' => $this->branchB->id,
                'name' => 'Beta 30',
                'price' => 3000.00,
                'duration_days' => 30,
                'category' => 'monthly',
                'is_active' => true,
            ]);

            $this->memberB = Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'MEM-0001',
                'first_name' => 'Vikram',
                'last_name' => 'Patil',
                'phone' => '9876500099',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });
    }

    private function makeUser(int $gymId, int $branchId, string $name, string $email, string $phone, string $role): User
    {
        return User::create([
            'gym_id' => $gymId,
            'primary_branch_id' => $branchId,
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => bcrypt('password123'),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    public function test_01_payments_plan_path_enforces_role_discount_limits(): void
    {
        // Front desk 99% discount bypass via /api/payments must be blocked (422)
        $this->actingAs($this->frontDeskA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'amount' => 40,
            'discount_amount' => 3960,
            'payment_method' => 'cash',
        ])->assertStatus(422);

        // Branch manager 20% discount (800 <= 1500 and <= 25%) succeeds
        $this->actingAs($this->managerA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'amount' => 3200,
            'discount_type' => 'percentage',
            'discount_value' => 20,
            'payment_method' => 'upi',
        ])->assertStatus(201);

        // Branch manager 30% discount (> 25%) refused (422)
        $this->actingAs($this->managerA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'amount' => 2800,
            'discount_type' => 'percentage',
            'discount_value' => 30,
            'payment_method' => 'cash',
            'force' => true,
        ])->assertStatus(422);
    }

    public function test_02_payments_plan_path_rejects_overpayment_above_fee(): void
    {
        $this->actingAs($this->ownerA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'amount' => 40000, // 10x plan price
            'payment_method' => 'cash',
        ])->assertStatus(422)
            ->assertJsonValidationErrors('paid_amount');
    }

    public function test_03_same_client_uuid_twice_on_renew_is_idempotent(): void
    {
        $uuid = (string) Str::uuid();

        $first = $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1500,
            'payment_method' => 'upi',
            'client_uuid' => $uuid,
        ])->assertStatus(201);

        $second = $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1500,
            'payment_method' => 'upi',
            'client_uuid' => $uuid,
        ])->assertStatus(200);

        $this->assertSame($first->json('membership.id'), $second->json('membership.id'));
        $this->assertSame(1, MemberMembership::withoutGlobalScopes()->where('member_id', $this->memberA->id)->count());
        $this->assertSame(1, Invoice::withoutGlobalScopes()->where('member_id', $this->memberA->id)->count());
        $this->assertSame(1, Payment::withoutGlobalScopes()->where('member_id', $this->memberA->id)->count());
    }

    public function test_04_double_renew_without_uuid_within_120s_returns_409_unless_forced(): void
    {
        $first = $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $dup = $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
        ])->assertStatus(409)
            ->assertJsonPath('code', 'possible_duplicate')
            ->assertJsonPath('existing_membership_id', $first->json('membership.id'));

        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
            'force' => true,
        ])->assertStatus(201);

        $this->assertSame(2, MemberMembership::withoutGlobalScopes()->where('member_id', $this->memberA->id)->count());
    }

    public function test_05_lead_convert_creates_invoice_ledger_and_enforces_discount_limits(): void
    {
        $leadBad = Lead::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'name' => 'Sumit Verma',
            'phone' => '9811100001',
            'status' => 'new',
        ]);

        // Front desk exceeding ₹500 / 10% limit rejected
        $this->actingAs($this->frontDeskA)->postJson("/api/leads/{$leadBad->id}/convert", [
            'membership_plan_id' => $this->planA->id,
            'discount_amount' => 1000,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(422);

        $leadGood = Lead::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'name' => 'Riya Kulkarni',
            'phone' => '9811100002',
            'status' => 'new',
        ]);

        $res = $this->actingAs($this->frontDeskA)->postJson("/api/leads/{$leadGood->id}/convert", [
            'membership_plan_id' => $this->planA->id,
            'discount_amount' => 400,
            'paid_amount' => 2000,
            'payment_method' => 'upi',
        ])->assertStatus(200);

        $memberId = $res->json('member.id');
        $invoice = Invoice::withoutGlobalScopes()->where('member_id', $memberId)->firstOrFail();
        $this->assertStringStartsWith('INV/', $invoice->invoice_number);
        $this->assertEquals(3600.00, (float) $invoice->total_amount);
        $this->assertEquals(2000.00, (float) $invoice->paid_amount);
        $this->assertEquals(1600.00, (float) $invoice->balance_due);
        $this->assertSame(1, MemberLedger::withoutGlobalScopes()->where('member_id', $memberId)->where('type', 'charge')->count());
        $this->assertSame(1, MemberLedger::withoutGlobalScopes()->where('member_id', $memberId)->where('type', 'payment')->count());
    }

    public function test_06_plain_payment_allocates_to_oldest_open_invoice_and_blocks_no_dues(): void
    {
        // Member with zero open invoices cannot take a floating payment
        $this->actingAs($this->ownerA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'amount' => 500,
            'payment_method' => 'cash',
        ])->assertStatus(422)
            ->assertJsonPath('message', 'No dues to collect. Choose a plan to renew.');

        // Create two open invoices directly via renewal (older due first)
        $plan2 = MembershipPlan::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'name' => 'Cardio 30',
            'price' => 2000.00,
            'duration_days' => 30,
            'is_active' => true,
        ]);

        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 3000, // leaves 1000 due
            'due_date' => now()->addDays(2)->toDateString(),
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $plan2->id,
            'paid_amount' => 0, // leaves 2000 due
            'due_date' => now()->addDays(10)->toDateString(),
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $oldest = Invoice::withoutGlobalScopes()->where('member_id', $this->memberA->id)->orderBy('due_date')->firstOrFail();

        // Collect 1500 without invoice_id: settles oldest (1000) + 500 on second
        $payRes = $this->actingAs($this->ownerA)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'amount' => 1500,
            'payment_method' => 'upi',
        ])->assertStatus(201);

        $this->assertEquals(0.00, (float) $oldest->fresh()->balance_due);
        $this->assertSame('paid', $oldest->fresh()->status);
        $this->assertEquals(1500.00, (float) $this->memberA->fresh()->outstanding_balance);
        $this->assertSame(2, PaymentAllocation::withoutGlobalScopes()->where('payment_id', $payRes->json('id'))->count());
    }

    public function test_07_sequential_numbering_per_gym_and_indian_financial_year_boundary(): void
    {
        $this->travelTo(Carbon::parse('2026-03-31 18:00:00', 'Asia/Kolkata'));
        $marchNums = [];
        for ($i = 1; $i <= 50; $i++) {
            $marchNums[] = NumberSequence::next($this->gymA->id, 'invoice');
        }
        $this->assertSame('INV/25-26/00001', $marchNums[0]);
        $this->assertSame('INV/25-26/00050', $marchNums[49]);
        $this->assertSame('INV/25-26/00001', NumberSequence::next($this->gymB->id, 'invoice'));

        // Cross financial year on 1 April 2026 -> resets cleanly to 26-27/00001
        $this->travelTo(Carbon::parse('2026-04-01 06:00:00', 'Asia/Kolkata'));
        $this->assertSame('INV/26-27/00001', NumberSequence::next($this->gymA->id, 'invoice'));

        // Live sale on 31 Mar vs 1 Apr uses matching financial years
        $this->travelTo(Carbon::parse('2026-03-31 12:00:00', 'Asia/Kolkata'));
        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $this->travelTo(Carbon::parse('2026-04-01 12:00:00', 'Asia/Kolkata'));
        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
            'force' => true,
        ])->assertStatus(201);

        $invNumbers = Invoice::withoutGlobalScopes()
            ->where('gym_id', $this->gymA->id)
            ->orderBy('id')
            ->pluck('invoice_number')
            ->all();

        $this->assertSame('INV/25-26/00051', $invNumbers[0]);
        $this->assertSame('INV/26-27/00002', $invNumbers[1]);
    }

    public function test_08_refund_numbering_is_gym_scoped_and_capped_at_remaining_refundable(): void
    {
        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 2000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $this->actingAs($this->ownerB)->postJson('/api/member-memberships/renew', [
            'member_id' => $this->memberB->id,
            'membership_plan_id' => $this->planB->id,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $payA = Payment::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->firstOrFail();
        $payB = Payment::withoutGlobalScopes()->where('gym_id', $this->gymB->id)->firstOrFail();

        $rfdA = $this->actingAs($this->ownerA)->postJson("/api/payments/{$payA->id}/refund", [
            'refund_amount' => 1200,
            'notes' => 'Partial refund 1',
        ])->assertStatus(201);

        $rfdB = $this->actingAs($this->ownerB)->postJson("/api/payments/{$payB->id}/refund", [
            'refund_amount' => 500,
            'notes' => 'Gym B refund 1',
        ])->assertStatus(201);

        $fy = NumberSequence::indianFinancialYear();
        $this->assertSame("RFD/{$fy}/00001", $rfdA->json('refund.receipt_number'));
        $this->assertSame("RFD/{$fy}/00001", $rfdB->json('refund.receipt_number'));

        // Remaining refundable on payA is 800; requesting 900 must fail 422
        $this->actingAs($this->ownerA)->postJson("/api/payments/{$payA->id}/refund", [
            'refund_amount' => 900,
            'notes' => 'Over refund attempt',
        ])->assertStatus(422);
    }

    public function test_09_duplicate_phone_blocked_across_create_update_and_lead_unless_allowed(): void
    {
        $res = $this->actingAs($this->ownerA)->postJson('/api/members', [
            'first_name' => 'Duplicate',
            'last_name' => 'Phone',
            'phone' => '+91 98765 00001',
        ])->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_phone')
            ->assertJsonPath('existing_member.id', $this->memberA->id)
            ->assertJsonPath('existing_member.member_code', 'MEM-0001');

        $this->actingAs($this->ownerA)->postJson('/api/members', [
            'first_name' => 'Family',
            'last_name' => 'Member',
            'phone' => '09876500001',
            'allow_duplicate_phone' => true,
        ])->assertStatus(201)
            ->assertJsonPath('phone', '9876500001');

        $leadDup = Lead::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'name' => 'Dup Lead',
            'phone' => '9876500001',
            'status' => 'new',
        ]);
        $this->actingAs($this->ownerA)->postJson("/api/leads/{$leadDup->id}/convert")
            ->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_phone');
    }

    public function test_10_every_sale_path_satisfies_financial_and_date_invariants(): void
    {
        $this->travelTo(Carbon::parse('2026-04-10 10:00:00', 'Asia/Kolkata'));

        // Path 1: /members registration with plan
        $mRes = $this->actingAs($this->ownerA)->postJson('/api/members', [
            'first_name' => 'Path',
            'last_name' => 'One',
            'phone' => '9810000001',
            'membership_plan_id' => $this->planA->id,
            'discount_type' => 'fixed',
            'discount_value' => 500,
            'paid_amount' => 1500,
            'payment_method' => 'cash',
        ])->assertStatus(201);
        $this->assertInvariantsForMember($mRes->json('id'), '2026-04-10', '2026-05-09');

        // Path 2: /member-memberships/renew
        $m2 = Member::create([
            'gym_id' => $this->gymA->id,
            'primary_branch_id' => $this->branchA->id,
            'member_code' => 'MEM-INV2',
            'first_name' => 'Path',
            'last_name' => 'Two',
            'phone' => '9810000002',
            'status' => 'active',
        ]);
        $this->actingAs($this->ownerA)->postJson('/api/member-memberships/renew', [
            'member_id' => $m2->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1000,
            'discount_amount' => 200,
            'payment_method' => 'upi',
        ])->assertStatus(201);
        $this->assertInvariantsForMember($m2->id, '2026-04-10', '2026-05-09');

        // Path 3: /payments with membership_plan_id
        $m3 = Member::create([
            'gym_id' => $this->gymA->id,
            'primary_branch_id' => $this->branchA->id,
            'member_code' => 'MEM-INV3',
            'first_name' => 'Path',
            'last_name' => 'Three',
            'phone' => '9810000003',
            'status' => 'active',
        ]);
        $this->actingAs($this->ownerA)->postJson('/api/payments', [
            'member_id' => $m3->id,
            'membership_plan_id' => $this->planA->id,
            'amount' => 2500,
            'discount_amount' => 500,
            'payment_method' => 'card',
        ])->assertStatus(201);
        $this->assertInvariantsForMember($m3->id, '2026-04-10', '2026-05-09');

        // Path 4: /leads/{id}/convert
        $lead = Lead::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'name' => 'Path Four',
            'phone' => '9810000004',
            'status' => 'new',
        ]);
        $lRes = $this->actingAs($this->ownerA)->postJson("/api/leads/{$lead->id}/convert", [
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 4000,
            'payment_method' => 'cash',
        ])->assertStatus(200);
        $this->assertInvariantsForMember($lRes->json('member.id'), '2026-04-10', '2026-05-09');
    }

    private function assertInvariantsForMember(int $memberId, string $expectedStart, string $expectedEnd): void
    {
        $member = Member::withoutGlobalScopes()->findOrFail($memberId);
        $membership = MemberMembership::withoutGlobalScopes()->where('member_id', $memberId)->firstOrFail();
        $invoice = Invoice::withoutGlobalScopes()->where('member_membership_id', $membership->id)->firstOrFail();
        $allocSum = (float) PaymentAllocation::withoutGlobalScopes()->where('invoice_id', $invoice->id)->sum('amount');

        $this->assertSame($expectedStart, $membership->start_date->toDateString());
        $this->assertSame($expectedEnd, $membership->end_date->toDateString());
        $this->assertEquals((float) $membership->final_price, (float) $invoice->total_amount);
        $this->assertEqualsWithDelta($allocSum, (float) $invoice->paid_amount, 0.005);
        $this->assertEqualsWithDelta(
            (float) $invoice->total_amount - (float) $invoice->paid_amount,
            (float) $member->outstanding_balance,
            0.005
        );
    }
}
