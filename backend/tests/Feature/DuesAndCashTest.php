<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\DailyCashClosing;
use App\Models\Expense;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PosOrder;
use App\Models\PosRefund;
use App\Models\Supplier;
use App\Models\SupplierPayment;
use App\Models\User;
use App\Models\VisitorPass;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DuesAndCashTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gym;
    protected Branch $branch;
    protected User $owner;
    protected User $frontDesk;
    protected MembershipPlan $plan;
    protected Member $member;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gym = Gym::create([
            'name' => 'Dues & Cash Gym',
            'slug' => 'dues-cash-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['attendance', 'finance', 'inventory_pos', 'leads_crm'],
            'settings' => [
                'invoice_prefix' => 'INV-',
                'gst_enabled' => false,
                'gst_inclusive' => true,
            ],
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
                'email' => 'owner@duescash.test',
                'phone' => '9800002221',
                'password' => bcrypt('password123'),
                'role' => 'gym_owner',
                'is_active' => true,
            ]);

            $this->frontDesk = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Front Desk Staff',
                'email' => 'desk@duescash.test',
                'phone' => '9800002222',
                'password' => bcrypt('password123'),
                'role' => 'front_desk',
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'Quarterly Plan',
                'price' => 4000.00,
                'duration_days' => 90,
                'category' => 'quarterly',
                'is_active' => true,
            ]);

            $this->member = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-DC-1',
                'first_name' => 'Suresh',
                'last_name' => 'Raina',
                'phone' => '9876522221',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });
    }

    public function test_01_due_breakdown_combines_membership_and_store_across_all_endpoints(): void
    {
        // 1. Sell 4000 plan with 1500 paid -> 2500 membership due
        $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 1500.00,
            'payment_method' => 'cash',
        ])->assertSuccessful();

        // 2. Create open store order (1200 total, 500 paid -> 700 store due) & unallocated 300 credit
        CurrentGym::run($this->gym, function () {
            PosOrder::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'order_number' => 'POS-TEST-001',
                'member_id' => $this->member->id,
                'subtotal' => 1200.00,
                'discount_amount' => 0,
                'tax_amount' => 0,
                'total_amount' => 1200.00,
                'paid_amount' => 500.00,
                'balance_due' => 700.00,
                'payment_method' => 'upi',
                'payment_status' => 'partial',
                'status' => 'completed',
                'order_date' => now()->toDateString(),
                'billed_by_user_id' => $this->frontDesk->id,
            ]);

            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->member->id,
                'receipt_number' => 'REC-ADV-1',
                'type' => 'payment',
                'amount' => 300.00,
                'payment_method' => 'upi',
                'payment_date' => now()->toDateString(),
                'status' => 'completed',
                'collected_by_user_id' => $this->owner->id,
            ]);

            $this->member->recalculateBalances();
        });

        $breakdown = $this->member->fresh()->dueBreakdown();
        $this->assertEquals(2500.00, $breakdown['membership']);
        $this->assertEquals(700.00, $breakdown['store']);
        $this->assertEquals(3200.00, $breakdown['total']);
        $this->assertEquals(300.00, $breakdown['credit']);
        $this->assertEquals(3200.00, (float) $this->member->fresh()->outstanding_balance);

        // Verify unified reporting across endpoints
        $dashRes = $this->actingAs($this->owner)->getJson('/api/owner-dashboard?period=this_month');
        $dashRes->assertStatus(200);
        $this->assertEquals(3200.00, (float) $dashRes->json('executive_kpis.outstanding_dues'));
        $this->assertEquals(2500.00, (float) $dashRes->json('executive_kpis.membership_dues'));
        $this->assertEquals(700.00, (float) $dashRes->json('executive_kpis.store_dues'));

        $pendingRes = $this->actingAs($this->owner)->getJson('/api/pending-payments');
        $pendingRes->assertStatus(200);
        $this->assertEquals(2500.00, (float) $pendingRes->json('kpis.total_outstanding'));
        $this->assertEquals(700.00, (float) $pendingRes->json('kpis.store_dues'));
        $this->assertEquals(3200.00, (float) $pendingRes->json('kpis.total_with_store'));

        $reportRes = $this->actingAs($this->owner)->getJson('/api/reports/dues');
        $reportRes->assertStatus(200);
        $this->assertEquals(3200.00, (float) $reportRes->json('total_dues_amount'));

        $actionRes = $this->actingAs($this->owner)->getJson('/api/action-center');
        $actionRes->assertStatus(200);
        $this->assertSame(1, $actionRes->json('radar.overdue_payments'));

        $portalRes = $this->actingAs($this->owner)->getJson('/api/member-portal/payments?member_id=' . $this->member->id);
        $portalRes->assertStatus(200);
        $this->assertEquals(3200.00, (float) $portalRes->json('outstanding_balance'));
        $this->assertEquals(700.00, (float) $portalRes->json('due_breakdown.store'));
    }

    public function test_02_refund_never_increases_member_dues_and_recalculate_dues_fixes_drift(): void
    {
        $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 4000.00,
            'payment_method' => 'cash',
        ])->assertSuccessful();

        $payment = Payment::where('member_id', $this->member->id)->firstOrFail();

        $this->actingAs($this->owner)->postJson("/api/payments/{$payment->id}/refund", [
            'refund_amount' => 1000.00,
            'payment_method' => 'cash',
            'notes' => 'Goodwill partial refund',
        ])->assertStatus(201);

        // Refund must never inflate dues above 0
        $this->assertEquals(0.00, (float) $this->member->fresh()->outstanding_balance);

        // Simulate stale cached outstanding_balance drift & repair with artisan command
        $this->member->update(['outstanding_balance' => 8888.00]);
        $this->artisan('gym:recalculate-dues', ['--gym' => $this->gym->id])->assertExitCode(0);
        $this->assertEquals(0.00, (float) $this->member->fresh()->outstanding_balance);
    }

    public function test_03_get_endpoints_never_write_invoices_and_backfill_requires_apply(): void
    {
        $legacy = CurrentGym::run($this->gym, function () {
            return MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->member->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => now()->subDays(20)->toDateString(),
                'end_date' => now()->addDays(70)->toDateString(),
                'status' => 'active',
                'total_price' => 6000.00,
                'discount_amount' => 0,
                'final_price' => 6000.00,
                'price_paid' => 1500.00,
                'balance_due' => 4500.00,
            ]);
        });

        // GET endpoints must NEVER synthesize invoices
        $pendingRes = $this->actingAs($this->owner)->getJson('/api/pending-payments');
        $pendingRes->assertStatus(200)->assertJsonPath('needs_backfill', true);

        $this->actingAs($this->owner)->getJson('/api/reports/aging')->assertStatus(200);
        $this->actingAs($this->owner)->getJson('/api/member-portal/payments?member_id=' . $this->member->id)->assertStatus(200);

        $this->assertSame(0, Invoice::withoutGlobalScopes()->where('gym_id', $this->gym->id)->count());

        // Dry run does not write
        $this->artisan('gym:backfill-invoices', ['--gym' => $this->gym->id])->assertExitCode(0);
        $this->assertSame(0, Invoice::withoutGlobalScopes()->where('gym_id', $this->gym->id)->count());

        // --apply writes sequential Opening balance invoice
        $this->artisan('gym:backfill-invoices', ['--gym' => $this->gym->id, '--apply' => true])->assertExitCode(0);

        $created = Invoice::withoutGlobalScopes()->where('member_membership_id', $legacy->id)->first();
        $this->assertNotNull($created);
        $this->assertSame('Opening balance', $created->notes);
        $this->assertStringStartsWith('INV/', $created->invoice_number);
        $this->assertEquals(4500.00, (float) $created->balance_due);

        $afterPending = $this->actingAs($this->owner)->getJson('/api/pending-payments');
        $afterPending->assertStatus(200)->assertJsonPath('needs_backfill', false);
    }

    public function test_04_cash_summary_tracks_all_in_and_out_sources_and_by_collector(): void
    {
        $today = now()->toDateString();

        CurrentGym::run($this->gym, function () use ($today) {
            // IN 1: Payments (2000 cash by owner, 1000 upi by owner)
            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->member->id,
                'receipt_number' => 'REC-IN-1',
                'type' => 'payment',
                'amount' => 2000.00,
                'payment_method' => 'cash',
                'payment_date' => $today,
                'status' => 'completed',
                'collected_by_user_id' => $this->owner->id,
            ]);
            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->member->id,
                'receipt_number' => 'REC-IN-2',
                'type' => 'payment',
                'amount' => 1000.00,
                'payment_method' => 'upi',
                'payment_date' => $today,
                'status' => 'completed',
                'collected_by_user_id' => $this->owner->id,
            ]);

            // IN 2: POS Order (500 cash by frontDesk)
            $posOrder = PosOrder::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'order_number' => 'POS-CASH-1',
                'subtotal' => 500.00,
                'total_amount' => 500.00,
                'paid_amount' => 500.00,
                'balance_due' => 0,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'status' => 'completed',
                'order_date' => $today,
                'billed_by_user_id' => $this->frontDesk->id,
            ]);

            // IN 3: Paid visitor passes (200 cash by frontDesk, 300 online)
            VisitorPass::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'pass_code' => 'VP-1',
                'full_name' => 'Walkin Visitor',
                'phone' => '9812345678',
                'base_amount' => 200.00,
                'gst_rate' => 0,
                'gst_amount' => 0,
                'total_amount' => 200.00,
                'currency' => 'INR',
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'valid_on' => $today,
                'check_in_at' => now(),
                'created_by_user_id' => $this->frontDesk->id,
            ]);
            VisitorPass::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'pass_code' => 'VP-2',
                'full_name' => 'Online Visitor',
                'phone' => '9812345679',
                'base_amount' => 300.00,
                'gst_rate' => 0,
                'gst_amount' => 0,
                'total_amount' => 300.00,
                'currency' => 'INR',
                'payment_method' => 'online',
                'payment_status' => 'paid',
                'valid_on' => $today,
                'check_in_at' => now(),
            ]);

            // OUT 1: Membership refund (400 cash)
            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->member->id,
                'receipt_number' => 'REF-OUT-1',
                'type' => 'refund',
                'amount' => 400.00,
                'payment_method' => 'cash',
                'payment_date' => $today,
                'status' => 'completed',
                'collected_by_user_id' => $this->owner->id,
            ]);

            // OUT 2: POS Refund (100 cash)
            PosRefund::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'pos_order_id' => $posOrder->id,
                'refund_number' => 'PREF-1',
                'amount' => 100.00,
                'payment_mode' => 'cash',
                'refund_date' => $today,
                'refunded_by_user_id' => $this->owner->id,
            ]);

            // OUT 3: Cash Expense (250 cash)
            Expense::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'title' => 'Drinking Water',
                'category' => 'other',
                'amount' => 250.00,
                'payment_mode' => 'cash',
                'expense_date' => $today,
                'recorded_by_user_id' => $this->frontDesk->id,
            ]);

            // OUT 4: Supplier Payments (350 cash + 1000 bank_transfer)
            $supplier = Supplier::create([
                'gym_id' => $this->gym->id,
                'name' => 'Nutrition Distributor',
                'phone' => '9900001111',
            ]);
            SupplierPayment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'supplier_id' => $supplier->id,
                'payment_number' => 'SP-1',
                'amount' => 350.00,
                'payment_mode' => 'cash',
                'payment_date' => $today,
                'paid_by_user_id' => $this->owner->id,
            ]);
            SupplierPayment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'supplier_id' => $supplier->id,
                'payment_number' => 'SP-2',
                'amount' => 1000.00,
                'payment_mode' => 'bank_transfer',
                'payment_date' => $today,
                'paid_by_user_id' => $this->owner->id,
            ]);
        });

        $res = $this->actingAs($this->owner)->getJson("/api/cash-closings/current?date={$today}");
        $res->assertStatus(200);

        // Cash IN = 2000 + 500 + 200 = 2700; Cash OUT = 400 + 100 + 250 + 350 = 1100; Expected = 1600
        $this->assertEquals(2700.00, (float) $res->json('summary.cash_collected'));
        $this->assertEquals(1100.00, (float) $res->json('summary.cash_expenses'));
        $this->assertEquals(1600.00, (float) $res->json('summary.expected_cash_in_hand'));
        $this->assertEquals(1000.00, (float) $res->json('summary.total_upi_collected'));
        $this->assertEquals(4000.00, (float) $res->json('summary.breakdown.in.total'));
        $this->assertEquals(2100.00, (float) $res->json('summary.breakdown.out.total'));
        $this->assertEquals(1900.00, (float) $res->json('summary.breakdown.net.total'));
        $this->assertEquals(300.00, (float) $res->json('summary.breakdown.in.by_source.visitor_passes.online'));

        // Cash by collector: owner 2000, frontDesk 700 (500 POS + 200 visitor pass)
        $collectors = collect($res->json('summary.by_collector'))->keyBy('user_id');
        $this->assertEquals(2000.00, (float) $collectors[$this->owner->id]['amount']);
        $this->assertEquals(700.00, (float) $collectors[$this->frontDesk->id]['amount']);
    }

    public function test_05_reclosing_closed_day_requires_owner_and_reason_and_audits_old_values(): void
    {
        $today = now()->toDateString();

        // Staff closes day first
        $firstClose = $this->actingAs($this->frontDesk)->postJson('/api/cash-closings/close', [
            'branch_id' => $this->branch->id,
            'closing_date' => $today,
            'opening_cash' => 500.00,
            'actual_cash_in_hand' => 500.00,
            'notes' => 'Evening close',
        ]);
        $firstClose->assertStatus(200);

        $closingRecord = DailyCashClosing::where('gym_id', $this->gym->id)->firstOrFail();
        $this->assertIsArray($closingRecord->breakdown);

        // Non-owner cannot re-close an already closed day -> 403
        $this->actingAs($this->frontDesk)->postJson('/api/cash-closings/close', [
            'branch_id' => $this->branch->id,
            'closing_date' => $today,
            'opening_cash' => 500.00,
            'actual_cash_in_hand' => 750.00,
            'reopen_reason' => 'Trying to edit',
        ])->assertStatus(403);

        // Owner without reopen_reason -> 422
        $this->actingAs($this->owner)->postJson('/api/cash-closings/close', [
            'branch_id' => $this->branch->id,
            'closing_date' => $today,
            'opening_cash' => 500.00,
            'actual_cash_in_hand' => 750.00,
        ])->assertStatus(422)->assertJsonValidationErrors(['reopen_reason']);

        // Owner with reopen_reason -> 200 and AuditLog stores previous values
        $this->actingAs($this->owner)->postJson('/api/cash-closings/close', [
            'branch_id' => $this->branch->id,
            'closing_date' => $today,
            'opening_cash' => 500.00,
            'actual_cash_in_hand' => 750.00,
            'reopen_reason' => 'Found cash envelope',
        ])->assertStatus(200);

        $audit = AuditLog::withoutGlobalScopes()
            ->where('gym_id', $this->gym->id)
            ->where('event', 'cash_register.reclosed')
            ->latest('id')
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('Found cash envelope', $audit->payload['reopen_reason']);
        $this->assertEquals(500.00, (float) $audit->payload['previous_values']['actual_cash_in_hand']);
        $this->assertEquals(750.00, (float) $audit->payload['new_values']['actual_cash_in_hand']);
    }

    public function test_06_invoice_cancel_and_membership_cancel_share_cleanup_and_ledger_debit(): void
    {
        // Sale 1: 4000 plan, 1500 paid, 2500 balance_due
        $sale1 = $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 1500.00,
            'payment_method' => 'cash',
        ])->assertSuccessful();

        $inv1Id = $sale1->json('invoice.id');
        $sub1Id = $sale1->json('membership.id');

        // Cancel via invoice endpoint
        $this->actingAs($this->owner)->postJson("/api/invoices/{$inv1Id}/cancel", [
            'reason' => 'Duplicate entry',
        ])->assertStatus(200);

        $inv1 = Invoice::withoutGlobalScopes()->findOrFail($inv1Id);
        $sub1 = MemberMembership::withoutGlobalScopes()->findOrFail($sub1Id);
        $this->assertSame('cancelled', $inv1->status);
        $this->assertEquals(0.00, (float) $inv1->balance_due);
        $this->assertStringContainsString('Cancelled: Duplicate entry', (string) $inv1->notes);
        $this->assertSame('cancelled', $sub1->status);
        $this->assertEquals(0.00, (float) $this->member->fresh()->outstanding_balance);
        $this->assertNotSame('active', $this->member->fresh()->status);

        // Sale 2: 4000 plan, 3000 paid
        $sale2 = $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 3000.00,
            'payment_method' => 'upi',
            'force' => true,
        ])->assertSuccessful();

        $sub2Id = $sale2->json('membership.id');
        $inv2Id = $sale2->json('invoice.id');

        // Over-refund > net paid (3000) blocked with 422
        $this->actingAs($this->owner)->postJson("/api/member-memberships/{$sub2Id}/cancel", [
            'reason' => 'Relocating',
            'refund_amount' => 3500.00,
            'refund_payment_method' => 'upi',
        ])->assertStatus(422)->assertJsonValidationErrors(['refund_amount']);

        // Valid cancel with 2000 refund
        $this->actingAs($this->owner)->postJson("/api/member-memberships/{$sub2Id}/cancel", [
            'reason' => 'Relocating',
            'refund_amount' => 2000.00,
            'refund_payment_method' => 'upi',
        ])->assertStatus(200);

        $inv2 = Invoice::withoutGlobalScopes()->findOrFail($inv2Id);
        $this->assertSame('cancelled', $inv2->status);
        $this->assertEquals(0.00, (float) $inv2->balance_due);

        $this->assertDatabaseHas('payments', [
            'gym_id' => $this->gym->id,
            'member_membership_id' => $sub2Id,
            'type' => 'refund',
            'amount' => 2000.00,
        ]);

        $this->assertDatabaseHas('member_ledgers', [
            'gym_id' => $this->gym->id,
            'member_id' => $this->member->id,
            'type' => 'refund',
            'debit' => 2000.00,
            'credit' => 0,
        ]);

        $this->assertEquals(0.00, (float) $this->member->fresh()->outstanding_balance);
    }
}
