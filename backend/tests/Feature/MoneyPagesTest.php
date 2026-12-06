<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Expense;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\User;
use App\Services\CashSummaryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MoneyPagesTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gymA;
    protected Branch $branchA;
    protected User $ownerA;
    protected User $deskA;
    protected Gym $gymB;
    protected Branch $branchB;
    protected User $ownerB;
    protected MembershipPlan $planA;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gymA = Gym::create([
            'name' => 'Akhada One',
            'slug' => 'akhada-one',
            'phone' => '9820010001',
            'email' => 'one@akhada.test',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['finance', 'members', 'pos_inventory'],
        ]);
        $this->branchA = Branch::create(['gym_id' => $this->gymA->id, 'name' => 'Main', 'code' => 'M1', 'is_primary' => true]);
        $this->ownerA = User::create([
            'gym_id' => $this->gymA->id,
            'primary_branch_id' => $this->branchA->id,
            'name' => 'Owner One',
            'email' => 'owner1@akhada.test',
            'password' => Hash::make('password'),
            'role' => User::ROLE_GYM_OWNER,
            'is_active' => true,
        ]);
        $this->ownerA->branches()->attach($this->branchA->id, ['gym_id' => $this->gymA->id]);

        $this->deskA = User::create([
            'gym_id' => $this->gymA->id,
            'primary_branch_id' => $this->branchA->id,
            'name' => 'Desk One',
            'email' => 'desk1@akhada.test',
            'password' => Hash::make('password'),
            'role' => User::ROLE_FRONT_DESK,
            'permissions' => ['payments.view', 'payments.record', 'cash.view', 'cash.manage', 'reports.financial'],
            'is_active' => true,
        ]);
        $this->deskA->branches()->attach($this->branchA->id, ['gym_id' => $this->gymA->id]);

        $this->planA = MembershipPlan::create([
            'gym_id' => $this->gymA->id,
            'name' => 'Monthly Pass',
            'duration_days' => 30,
            'price' => 1500,
            'is_active' => true,
        ]);

        $this->gymB = Gym::create([
            'name' => 'Other Gym',
            'slug' => 'other-gym',
            'phone' => '9820020002',
            'email' => 'two@akhada.test',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['finance', 'members'],
        ]);
        $this->branchB = Branch::create(['gym_id' => $this->gymB->id, 'name' => 'West', 'code' => 'W1', 'is_primary' => true]);
        $this->ownerB = User::create([
            'gym_id' => $this->gymB->id,
            'primary_branch_id' => $this->branchB->id,
            'name' => 'Owner Two',
            'email' => 'owner2@akhada.test',
            'password' => Hash::make('password'),
            'role' => User::ROLE_GYM_OWNER,
            'is_active' => true,
        ]);
        $this->ownerB->branches()->attach($this->branchB->id, ['gym_id' => $this->gymB->id]);
    }

    public function test_money_today_matches_cash_summary_and_shows_refunds_negative_and_isolates_gyms(): void
    {
        $today = now('Asia/Kolkata')->toDateString();
        $mA = Member::create([
            'gym_id' => $this->gymA->id, 'primary_branch_id' => $this->branchA->id,
            'member_code' => 'A-1', 'first_name' => 'Amit', 'phone' => '9820011111', 'status' => 'active',
        ]);
        $mB = Member::create([
            'gym_id' => $this->gymB->id, 'primary_branch_id' => $this->branchB->id,
            'member_code' => 'B-1', 'first_name' => 'Bob', 'phone' => '9820022222', 'status' => 'active',
        ]);

        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mA->id,
            'receipt_number' => 'REC-1', 'type' => 'payment', 'amount' => 3000, 'payment_method' => 'cash',
            'payment_date' => $today, 'status' => 'completed', 'collected_by_user_id' => $this->ownerA->id,
        ]);
        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mA->id,
            'receipt_number' => 'REF-1', 'type' => 'refund', 'amount' => 500, 'payment_method' => 'cash',
            'payment_date' => $today, 'status' => 'completed', 'collected_by_user_id' => $this->ownerA->id,
        ]);
        Payment::create([
            'gym_id' => $this->gymB->id, 'branch_id' => $this->branchB->id, 'member_id' => $mB->id,
            'receipt_number' => 'REC-B', 'type' => 'payment', 'amount' => 9999, 'payment_method' => 'upi',
            'payment_date' => $today, 'status' => 'completed', 'collected_by_user_id' => $this->ownerB->id,
        ]);

        $res = $this->actingAs($this->ownerA)->getJson("/api/money/today?date={$today}");
        $res->assertOk();

        $summary = app(\App\Support\CurrentGym::class)::run($this->gymA, fn () => app(CashSummaryService::class)->forDay($this->branchA->id, $today));
        $this->assertEquals((float) $summary['in']['total'], (float) $res->json('in'));
        $this->assertEquals((float) $summary['out']['total'], (float) $res->json('out'));
        $this->assertEquals(2500.0, (float) $res->json('in_drawer'));

        $entries = collect($res->json('entries'));
        $refundEntry = $entries->firstWhere('kind', 'refund');
        $this->assertNotNull($refundEntry);
        $this->assertLessThan(0, (float) $refundEntry['amount']);
        $this->assertTrue((bool) $refundEntry['is_minus']);
        $this->assertNull($entries->firstWhere('receipt_number', 'REC-B'));
    }

    public function test_pending_payments_bucket_and_query_budget_for_50_rows(): void
    {
        $today = now()->toDateString();

        for ($i = 1; $i <= 50; $i++) {
            $m = Member::create([
                'gym_id' => $this->gymA->id, 'primary_branch_id' => $this->branchA->id,
                'member_code' => "UD-{$i}", 'first_name' => "User{$i}", 'phone' => '98200' . str_pad((string) $i, 5, '0', STR_PAD_LEFT),
                'status' => 'active', 'outstanding_balance' => 1000,
            ]);
            Invoice::create([
                'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m->id,
                'invoice_number' => "INV-U-{$i}", 'invoice_date' => now()->subDays(10)->toDateString(),
                'due_date' => $i <= 30 ? now()->subDays(5)->toDateString() : now()->addDays(3)->toDateString(),
                'original_amount' => 1000, 'final_amount' => 1000, 'paid_amount' => 0, 'balance_due' => 1000,
                'status' => 'unpaid',
            ]);
        }

        // Verify query budget <= 15 on 50 rows
        DB::flushQueryLog();
        DB::enableQueryLog();
        $resLate = $this->actingAs($this->ownerA)->getJson('/api/pending-payments?bucket=late&per_page=50');
        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();

        $resLate->assertOk();
        $this->assertLessThanOrEqual(15, $queries);
        $this->assertCount(30, $resLate->json('invoices.data'));

        foreach ($resLate->json('invoices.data') as $row) {
            $this->assertLessThan($today, substr((string) $row['due_date'], 0, 10));
        }
    }

    public function test_recurring_expense_drafts_idempotent_and_excluded_until_confirmed(): void
    {
        Storage::fake('public');

        $srcDate = '2026-10-05';
        $res = $this->actingAs($this->ownerA)->post('/api/expenses', [
            'category' => 'rent',
            'title' => 'Gym Hall Rent',
            'amount' => 25000,
            'payment_mode' => 'bank_transfer',
            'expense_date' => $srcDate,
            'repeat_monthly' => 1,
            'receipt' => UploadedFile::fake()->createWithContent(
                'rent-bill.jpg',
                "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xD9"
            ),
        ]);
        $res->assertStatus(201);
        $this->assertTrue((bool) $res->json('repeat_monthly'));
        $this->assertNotEmpty($res->json('receipt_url'));

        // Run recurring draft job twice for 2026-11-05 -> creates ONE draft
        Artisan::call('gym:draft-recurring-expenses', ['--date' => '2026-11-05']);
        Artisan::call('gym:draft-recurring-expenses', ['--date' => '2026-11-05']);

        $drafts = Expense::withoutGlobalScopes()
            ->where('gym_id', $this->gymA->id)
            ->where('is_draft', true)
            ->get();
        $this->assertCount(1, $drafts);
        $draft = $drafts->first();

        // Draft excluded from CashSummaryService & monthly report
        $summaryBefore = app(\App\Support\CurrentGym::class)::run($this->gymA, fn () => app(CashSummaryService::class)->forDay($this->branchA->id, '2026-11-05'));
        $this->assertEquals(0.0, (float) $summaryBefore['out']['total']);

        $reportBefore = $this->actingAs($this->ownerA)->getJson('/api/reports/monthly?year=2026&month=11');
        $reportBefore->assertOk()->assertJsonPath('total_expenses', 0);

        // Confirm draft -> now included
        $this->actingAs($this->ownerA)
            ->postJson("/api/expenses/{$draft->id}/confirm", ['expense_date' => '2026-11-05'])
            ->assertOk()
            ->assertJsonPath('is_draft', false);

        $reportAfter = $this->actingAs($this->ownerA)->getJson('/api/reports/monthly?year=2026&month=11');
        $reportAfter->assertOk()->assertJsonPath('total_expenses', 25000);
    }

    public function test_close_day_stores_denominations_and_exact_discrepancy(): void
    {
        $today = now('Asia/Kolkata')->toDateString();
        $m = Member::create([
            'gym_id' => $this->gymA->id, 'primary_branch_id' => $this->branchA->id,
            'member_code' => 'C-1', 'first_name' => 'CashUser', 'phone' => '9820033333', 'status' => 'active',
        ]);
        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m->id,
            'receipt_number' => 'REC-CASH', 'type' => 'payment', 'amount' => 1000, 'payment_method' => 'cash',
            'payment_date' => $today, 'status' => 'completed', 'collected_by_user_id' => $this->ownerA->id,
        ]);

        // Opening 500 + cash collected 1000 = expected 1500. Counted notes = 2*500 + 2*200 = 1400 -> discrepancy -100
        $res = $this->actingAs($this->ownerA)->postJson('/api/cash-closings/close', [
            'branch_id' => $this->branchA->id,
            'closing_date' => $today,
            'opening_cash' => 500,
            'actual_cash_in_hand' => 1400,
            'denominations' => ['500' => 2, '200' => 2, '100' => 0, '50' => 0, '20' => 0, '10' => 0, 'coins' => 0],
            'notes' => 'Change given',
        ]);

        $res->assertOk();
        $this->assertEquals(-100.0, (float) $res->json('closing.cash_discrepancy'));
        $this->assertEquals(2, (int) $res->json('closing.breakdown.denominations.500'));
    }

    public function test_reports_questions_matches_existing_endpoints_hides_staff_for_front_desk_and_isolates_gyms(): void
    {
        $ym = now('Asia/Kolkata')->format('Y-m');
        [$year, $month] = explode('-', $ym);

        $m1 = Member::create([
            'gym_id' => $this->gymA->id, 'primary_branch_id' => $this->branchA->id,
            'member_code' => 'Q-1', 'first_name' => 'Kiran', 'phone' => '9820044444', 'status' => 'active',
        ]);
        $sub = MemberMembership::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
            'membership_plan_id' => $this->planA->id, 'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(5)->toDateString(), 'price_paid' => 1000, 'final_price' => 1500, 'status' => 'active',
        ]);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
            'member_membership_id' => $sub->id, 'invoice_number' => 'INV-Q-1', 'invoice_date' => now()->toDateString(),
            'due_date' => now()->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 1000, 'balance_due' => 500, 'status' => 'partially_paid',
        ]);
        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
            'receipt_number' => 'REC-Q-1', 'type' => 'payment', 'amount' => 1000, 'payment_method' => 'upi',
            'payment_date' => now()->toDateString(), 'status' => 'completed', 'collected_by_user_id' => $this->ownerA->id,
        ]);

        // Noise in Gym B
        $mB = Member::create([
            'gym_id' => $this->gymB->id, 'primary_branch_id' => $this->branchB->id,
            'member_code' => 'QB-1', 'first_name' => 'GymB', 'phone' => '9820099999', 'status' => 'active',
        ]);
        Payment::create([
            'gym_id' => $this->gymB->id, 'branch_id' => $this->branchB->id, 'member_id' => $mB->id,
            'receipt_number' => 'REC-QB', 'type' => 'payment', 'amount' => 8000, 'payment_method' => 'cash',
            'payment_date' => now()->toDateString(), 'status' => 'completed', 'collected_by_user_id' => $this->ownerB->id,
        ]);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $qRes = $this->actingAs($this->ownerA)->getJson("/api/reports/questions?month={$ym}");
        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();

        $qRes->assertOk();
        $this->assertLessThanOrEqual(12, $queries);

        $monthlyRes = $this->actingAs($this->ownerA)->getJson("/api/reports/monthly?year={$year}&month=" . (int) $month)->assertOk();
        $duesRes = $this->actingAs($this->ownerA)->getJson('/api/reports/dues')->assertOk();
        $memRes = $this->actingAs($this->ownerA)->getJson('/api/reports/memberships')->assertOk();

        $this->assertEquals((float) $monthlyRes->json('net_collections'), (float) $qRes->json('earned.this_month'));
        $this->assertEquals((float) $duesRes->json('total_dues_amount'), (float) $qRes->json('unpaid.total_due'));
        $this->assertEquals((int) $memRes->json('expiring_7_days_count'), (int) $qRes->json('leaving.ending_7_count'));
        $this->assertCount(1, $qRes->json('plans_selling'));
        $this->assertNotNull($qRes->json('staff_collected'));

        // Front desk sees hidden staff_collected
        $deskRes = $this->actingAs($this->deskA)->getJson("/api/reports/questions?month={$ym}")->assertOk();
        $this->assertNull($deskRes->json('staff_collected'));
    }
}
