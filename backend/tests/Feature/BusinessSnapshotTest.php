<?php

namespace Tests\Feature;

use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Expense;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PosOrder;
use App\Models\PosOrderItem;
use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\ProductBranchStock;
use App\Models\User;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BusinessSnapshotTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branchA;
    private Branch $branchB;
    private User $owner;
    private User $managerA;
    private User $trainer;
    private User $frontDesk;
    private MembershipPlan $plan;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->travelTo(Carbon::parse('2026-12-15 10:15:00', 'Asia/Kolkata'));

        $this->gym = Gym::create([
            'name' => 'Snapshot Gym',
            'slug' => 'snapshot-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance', 'pos_inventory', 'leads_crm', 'pt_trainers'],
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branchA = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Downtown',
                'code' => 'DOWN',
                'is_primary' => true,
                'is_active' => true,
            ]);
            $this->branchB = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Westside',
                'code' => 'WEST',
                'is_primary' => false,
                'is_active' => true,
            ]);

            $this->owner = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Owner',
                'email' => 'owner@snap.test',
                'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);
            $this->managerA = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Manager A',
                'email' => 'mgr@snap.test',
                'password' => 'password123',
                'role' => User::ROLE_BRANCH_MANAGER,
                'is_active' => true,
            ]);
            $this->trainer = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Trainer',
                'email' => 'trainer@snap.test',
                'password' => 'password123',
                'role' => User::ROLE_TRAINER,
                'is_active' => true,
            ]);
            $this->frontDesk = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Front Desk',
                'email' => 'desk@snap.test',
                'password' => 'password123',
                'role' => User::ROLE_FRONT_DESK,
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'name' => 'Monthly',
                'duration_days' => 30,
                'price' => 2000,
                'is_active' => true,
            ]);
        });
    }

    public function test_profit_mid_month_same_days_udhar_store_branches_and_query_limit(): void
    {
        CurrentGym::run($this->gym, function () {
            // Active valid member via isValidOn even if members.status is 'inactive'
            $m1 = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'M-1',
                'first_name' => 'Asha',
                'phone' => '9800000001',
                'status' => 'inactive',
                'joined_date' => '2026-12-02',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m1->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => '2026-12-01',
                'end_date' => '2026-12-20',
                'status' => 'active',
                'total_price' => 2000,
                'final_price' => 2000,
                'price_paid' => 2000,
                'balance_due' => 0,
            ]);

            // Member marked status=active on table, but expired membership -> should NOT count in active!
            $m2 = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'M-2',
                'first_name' => 'Vikram',
                'phone' => '9800000002',
                'status' => 'active',
                'joined_date' => '2026-10-01',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m2->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => '2026-10-01',
                'end_date' => '2026-11-30',
                'status' => 'active',
                'total_price' => 2000,
                'final_price' => 2000,
                'price_paid' => 2000,
                'balance_due' => 0,
            ]);

            // Branch B active member
            $m3 = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'M-3',
                'first_name' => 'Sonia',
                'phone' => '9800000003',
                'status' => 'active',
                'joined_date' => '2026-12-10',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branchB->id,
                'member_id' => $m3->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => '2026-12-10',
                'end_date' => '2027-01-10',
                'status' => 'active',
                'total_price' => 2000,
                'final_price' => 2000,
                'price_paid' => 2000,
                'balance_due' => 0,
            ]);

            // Payments: today (2026-12-15), earlier this month, last month 1..15, last month 20 (excluded from same_days)
            Payment::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'collected_by_user_id' => $this->owner->id, 'amount' => 4000, 'payment_method' => 'card',
                'payment_date' => '2026-12-15', 'status' => 'completed', 'type' => 'payment',
            ]);
            Payment::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'collected_by_user_id' => $this->owner->id, 'amount' => 10000, 'payment_method' => 'upi',
                'payment_date' => '2026-12-05', 'status' => 'completed', 'type' => 'payment',
            ]);
            Payment::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'collected_by_user_id' => $this->owner->id, 'amount' => 2000, 'payment_method' => 'cash',
                'payment_date' => '2026-12-08', 'status' => 'completed', 'type' => 'payment',
            ]);
            Payment::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'collected_by_user_id' => $this->owner->id, 'amount' => 8000, 'payment_method' => 'cash',
                'payment_date' => '2026-11-10', 'status' => 'completed', 'type' => 'payment',
            ]);
            Payment::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'collected_by_user_id' => $this->owner->id, 'amount' => 5000, 'payment_method' => 'cash',
                'payment_date' => '2026-11-22', 'status' => 'completed', 'type' => 'payment',
            ]);

            // Expenses: Dec 1..15 total = 3000 (cash today 500)
            Expense::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id,
                'title' => 'Cleaning', 'category' => 'maintenance', 'amount' => 500,
                'payment_mode' => 'cash', 'expense_date' => '2026-12-15', 'recorded_by_user_id' => $this->owner->id,
            ]);
            Expense::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id,
                'title' => 'Rent', 'category' => 'rent', 'amount' => 2500,
                'payment_mode' => 'bank_transfer', 'expense_date' => '2026-12-03', 'recorded_by_user_id' => $this->owner->id,
            ]);

            // Store: product + low stock + expiring batch + POS order today (total 1200, paid 700 bank_transfer, cost 700 -> store_profit 500, store udhar 500)
            $prod = Product::create([
                'gym_id' => $this->gym->id, 'name' => 'Whey', 'sku' => 'WHY-1', 'category' => 'supplement',
                'cost_price' => 700, 'selling_price' => 1200, 'min_stock_alert' => 5, 'is_active' => true,
            ]);
            ProductBranchStock::create(['gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'product_id' => $prod->id, 'quantity' => 3]);
            ProductBatch::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'product_id' => $prod->id,
                'batch_number' => 'B1', 'initial_quantity' => 5, 'current_quantity' => 3,
                'cost_price' => 700, 'expiry_date' => '2026-12-28',
            ]);
            $order = PosOrder::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'order_number' => 'POS-1', 'subtotal' => 1200, 'discount_amount' => 0, 'tax_amount' => 0,
                'total_amount' => 1200, 'paid_amount' => 700, 'balance_due' => 500,
                'payment_method' => 'bank_transfer', 'payment_status' => 'partial', 'status' => 'completed',
                'order_date' => '2026-12-15', 'billed_by_user_id' => $this->owner->id,
            ]);
            PosOrderItem::create([
                'pos_order_id' => $order->id, 'product_id' => $prod->id, 'quantity' => 1,
                'unit_price' => 1200, 'unit_cost_at_sale' => 700, 'total_amount' => 1200,
            ]);

            // Membership invoice overdue 1500
            Invoice::create([
                'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id,
                'invoice_number' => 'INV-50', 'subtotal' => 1500, 'discount_amount' => 0, 'tax_amount' => 0,
                'total_amount' => 1500, 'paid_amount' => 0, 'balance_due' => 1500,
                'status' => 'unpaid', 'invoice_date' => '2026-12-01', 'due_date' => '2026-12-10',
            ]);

            // Visits today
            AttendanceLog::create(['gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'member_id' => $m1->id, 'check_in_at' => now('Asia/Kolkata')]);

            // Leads
            Lead::create(['gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'name' => 'L1', 'phone' => '98001', 'status' => 'trial_booked', 'trial_date' => '2026-12-12']);
            Lead::create(['gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'name' => 'L2', 'phone' => '98002', 'status' => 'converted', 'trial_date' => '2026-12-05']);

            // Action item pending
            ActionItem::create(['gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id, 'type' => 'dues_overdue', 'severity' => 'critical', 'title' => 'Due', 'status' => 'pending', 'due_date' => '2026-12-10']);
        });

        DB::flushQueryLog();
        DB::enableQueryLog();

        $res = $this->actingAs($this->owner)->getJson('/api/today/business?branch_id=' . $this->branchA->id);

        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $res->assertOk()
            ->assertJsonPath('today.in', 4700)
            ->assertJsonPath('today.out', 500)
            ->assertJsonPath('today.by_method.card', 4000)
            ->assertJsonPath('today.by_method.bank_transfer', 700)
            ->assertJsonPath('today.vs_same_day_last_week_pct', 135)
            ->assertJsonPath('month.collections', 16000)
            ->assertJsonPath('month.collections_last_month_same_days', 8000)
            ->assertJsonPath('month.collections_last_month_total', 13000)
            ->assertJsonPath('month.expenses', 3000)
            ->assertJsonPath('month.store_sales', 1200)
            ->assertJsonPath('month.store_cost', 700)
            ->assertJsonPath('month.store_profit', 500)
            ->assertJsonPath('month.profit', 13500)
            ->assertJsonPath('month.udhar.membership', 1500)
            ->assertJsonPath('month.udhar.store', 500)
            ->assertJsonPath('month.udhar.total', 2000)
            ->assertJsonPath('month.udhar.overdue', 1500)
            ->assertJsonPath('members.active', 1)
            ->assertJsonPath('members.new_this_month', 1)
            ->assertJsonPath('members.ending_7_days', 1)
            ->assertJsonPath('members.renewal_rate_30d', null)
            ->assertJsonPath('members.visits_today', 1)
            ->assertJsonPath('growth.enquiries_month', 2)
            ->assertJsonPath('growth.trials_month', 2)
            ->assertJsonPath('growth.converted_month', 1)
            ->assertJsonPath('growth.conversion_pct', 50)
            ->assertJsonPath('store.enabled', true)
            ->assertJsonPath('store.sales_today', 1200)
            ->assertJsonPath('store.low_stock', 1)
            ->assertJsonPath('store.expiring_30d', 1)
            ->assertJsonCount(30, 'trend_30d')
            ->assertJsonCount(2, 'branches');

        $this->assertSame(4700.0, round((float) array_sum($res->json('today.by_method')), 2));
        $this->assertArrayNotHasKey('profit', $res->json('branches.0'));
        $this->assertLessThanOrEqual(25, count($queries), 'Expected <= 25 queries, got ' . count($queries));

        // Cross-endpoint numeric parity: Udhar = Pending Payments, Month collections = Payments page
        $pendingRes = $this->actingAs($this->owner)->getJson('/api/pending-payments?branch_id=' . $this->branchA->id);
        $pendingRes->assertOk();
        $this->assertSame((float) $res->json('month.udhar.total'), (float) $pendingRes->json('kpis.total_with_store'));
        $this->assertSame((float) $res->json('month.udhar.overdue'), (float) $pendingRes->json('kpis.overdue_amount'));

        $paymentsRes = $this->actingAs($this->owner)->getJson('/api/payments?branch_id=' . $this->branchA->id . '&from=2026-12-01&to=2026-12-15');
        $paymentsRes->assertOk();
        $this->assertSame((float) $res->json('month.collections'), (float) $paymentsRes->json('summary.total_amount'));

        // All-branches aggregate works for owner
        $allRes = $this->actingAs($this->owner)->getJson('/api/today/business?branch_id=all');
        $allRes->assertOk()->assertJsonPath('members.active', 2)->assertJsonPath('members.new_this_month', 2);
    }

    public function test_renewal_rate_computed_above_five_and_null_below_five(): void
    {
        CurrentGym::run($this->gym, function () {
            for ($i = 1; $i <= 5; $i++) {
                $m = Member::create([
                    'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branchA->id,
                    'member_code' => "R-{$i}", 'first_name' => "Member {$i}", 'phone' => "981000000{$i}",
                    'status' => 'active', 'joined_date' => '2026-10-01',
                ]);
                MemberMembership::create([
                    'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id,
                    'member_id' => $m->id, 'membership_plan_id' => $this->plan->id,
                    'start_date' => '2026-11-01', 'end_date' => '2026-12-01', 'status' => 'expired',
                    'total_price' => 1000, 'final_price' => 1000, 'price_paid' => 1000, 'balance_due' => 0,
                ]);
                if ($i <= 4) {
                    // 4 out of 5 renewed within 15 days (80%)
                    MemberMembership::create([
                        'gym_id' => $this->gym->id, 'branch_id' => $this->branchA->id,
                        'member_id' => $m->id, 'membership_plan_id' => $this->plan->id,
                        'start_date' => '2026-12-05', 'end_date' => '2027-01-04', 'status' => 'active',
                        'total_price' => 1000, 'final_price' => 1000, 'price_paid' => 1000, 'balance_due' => 0,
                    ]);
                }
            }
        });

        $this->actingAs($this->owner)
            ->getJson('/api/today/business?branch_id=' . $this->branchA->id)
            ->assertOk()
            ->assertJsonPath('members.renewal_rate_30d', 80)
            ->assertJsonPath('members.expired_30_days_not_renewed', 1);
    }

    public function test_role_permissions_branch_isolation_and_pos_module_off(): void
    {
        $this->actingAs($this->trainer)->getJson('/api/today/business')->assertStatus(403);
        $this->actingAs($this->frontDesk)->getJson('/api/today/business')->assertStatus(403);

        // Manager cannot open other branch or see multi-branch array even with branch_id=all
        $this->actingAs($this->managerA)->getJson('/api/today/business?branch_id=' . $this->branchB->id)->assertStatus(403);
        $this->actingAs($this->managerA)->getJson('/api/today/business?branch_id=all')
            ->assertOk()
            ->assertJsonCount(0, 'branches');

        // Disable pos_inventory -> store.enabled = false
        $this->gym->update(['modules' => ['overview', 'members', 'attendance', 'finance']]);
        Cache::flush();

        $this->actingAs($this->owner)->getJson('/api/today/business?branch_id=' . $this->branchA->id)
            ->assertOk()
            ->assertJsonPath('store.enabled', false);

        // Tenant isolation: another gym never leaks
        $otherGym = Gym::create(['name' => 'Other', 'slug' => 'other-snap', 'currency' => 'INR', 'status' => Gym::STATUS_ACTIVE]);
        $otherOwner = null;
        CurrentGym::run($otherGym, function () use (&$otherOwner, $otherGym) {
            $b = Branch::create(['gym_id' => $otherGym->id, 'name' => 'O', 'code' => 'O1', 'is_primary' => true, 'is_active' => true]);
            $otherOwner = User::create([
                'gym_id' => $otherGym->id, 'primary_branch_id' => $b->id,
                'name' => 'O Owner', 'email' => 'o@o.test', 'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER, 'is_active' => true,
            ]);
        });

        $this->actingAs($otherOwner)->getJson('/api/today/business')
            ->assertOk()
            ->assertJsonPath('month.collections', 0)
            ->assertJsonPath('members.active', 0);
    }
}
