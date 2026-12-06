<?php

namespace Tests\Feature;

use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\User;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TodayTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branch;
    private User $owner;
    private User $trainer;
    private User $otherTrainer;
    private User $frontDeskNoLeads;
    private Member $assignedMember;
    private Member $otherMember;

    protected function setUp(): void
    {
        parent::setUp();
        // Pin the clock to midday so "today" counts do not flip near midnight.
        $this->travelTo(now()->setTime(12, 0));
        Cache::flush();

        $this->gym = Gym::create([
            'name' => 'Akhada One',
            'slug' => 'akhada-one',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance', 'pt_trainers', 'leads_crm'],
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Main Akhada',
                'code' => 'MAIN',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->owner = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Owner',
                'email' => 'owner@akhada.test',
                'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);

            $this->trainer = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Coach A',
                'email' => 'coach.a@akhada.test',
                'password' => 'password123',
                'role' => User::ROLE_TRAINER,
                'is_active' => true,
            ]);

            $this->otherTrainer = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Coach B',
                'email' => 'coach.b@akhada.test',
                'password' => 'password123',
                'role' => User::ROLE_TRAINER,
                'is_active' => true,
            ]);

            $this->frontDeskNoLeads = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Desk Staff',
                'email' => 'desk@akhada.test',
                'password' => 'password123',
                'role' => User::ROLE_FRONT_DESK,
                'permissions' => ['payments.view', 'members.view', 'attendance.view'],
                'is_active' => true,
            ]);

            MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'name' => 'Monthly',
                'duration_days' => 30,
                'price' => 1500,
                'is_active' => true,
            ]);

            GymQrCode::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'token' => 'qr-main-token',
                'code' => 'QRMAIN',
                'name' => 'Gate QR',
                'is_active' => true,
            ]);

            $this->assignedMember = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'assigned_trainer_id' => $this->trainer->id,
                'member_code' => 'MEM-101',
                'first_name' => 'Rohan',
                'last_name' => 'Shinde',
                'phone' => '9876500001',
                'status' => 'active',
                'joined_date' => now()->subDays(20)->toDateString(),
            ]);

            $this->otherMember = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'assigned_trainer_id' => $this->otherTrainer->id,
                'member_code' => 'MEM-102',
                'first_name' => 'Kiran',
                'last_name' => 'Desai',
                'phone' => '9876500002',
                'status' => 'active',
                'joined_date' => now()->subDays(15)->toDateString(),
            ]);

            $invoice = Invoice::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->assignedMember->id,
                'invoice_number' => 'INV-9001',
                'subtotal' => 1500,
                'discount_amount' => 0,
                'tax_amount' => 0,
                'total_amount' => 1500,
                'paid_amount' => 0,
                'balance_due' => 1500,
                'status' => 'unpaid',
                'invoice_date' => now()->subDays(5)->toDateString(),
                'due_date' => now()->subDay()->toDateString(),
            ]);

            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->assignedMember->id,
                'invoice_id' => $invoice->id,
                'collected_by_user_id' => $this->owner->id,
                'amount' => 500,
                'payment_method' => 'cash',
                'payment_date' => now()->toDateString(),
                'status' => 'completed',
                'type' => 'payment',
            ]);

            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->otherMember->id,
                'collected_by_user_id' => $this->owner->id,
                'amount' => 1200,
                'payment_method' => 'upi',
                'payment_date' => now()->toDateString(),
                'status' => 'completed',
                'type' => 'payment',
            ]);

            AttendanceLog::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->assignedMember->id,
                'check_in_at' => now(),
                'method' => 'front_desk',
            ]);

            AttendanceLog::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->otherMember->id,
                'check_in_at' => now()->subHours(2),
                'check_out_at' => now()->subHour(),
                'method' => 'front_desk',
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'dues_overdue',
                'severity' => 'critical',
                'title' => 'Rohan Shinde overdue',
                'reference_type' => 'invoice',
                'reference_id' => $invoice->id,
                'metadata' => ['member_id' => $this->assignedMember->id, 'phone' => '9876500001', 'amount' => 1500, 'due_date' => now()->subDay()->toDateString()],
                'status' => 'pending',
                'due_date' => now()->subDay()->toDateString(),
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'absent_member',
                'severity' => 'warning',
                'title' => 'Rohan absent 9 days',
                'reference_type' => 'member',
                'reference_id' => $this->assignedMember->id,
                'metadata' => ['member_id' => $this->assignedMember->id, 'phone' => '9876500001'],
                'status' => 'pending',
                'due_date' => now()->toDateString(),
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'birthday_today',
                'severity' => 'info',
                'title' => 'Birthday: Rohan',
                'reference_type' => 'member',
                'reference_id' => $this->assignedMember->id,
                'metadata' => ['member_id' => $this->assignedMember->id, 'phone' => '9876500001'],
                'status' => 'pending',
                'due_date' => now()->toDateString(),
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'absent_member',
                'severity' => 'critical',
                'title' => 'Kiran absent',
                'reference_type' => 'member',
                'reference_id' => $this->otherMember->id,
                'metadata' => ['member_id' => $this->otherMember->id, 'phone' => '9876500002'],
                'status' => 'pending',
                'due_date' => now()->subDays(2)->toDateString(),
            ]);

            $lead = Lead::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'Amit Enquiry',
                'phone' => '9876500099',
                'status' => 'new',
                'followup_date' => now()->toDateString(),
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'lead_followup',
                'severity' => 'warning',
                'title' => 'Follow up lead: Amit',
                'reference_type' => 'lead',
                'reference_id' => $lead->id,
                'metadata' => ['lead_id' => $lead->id, 'phone' => '9876500099'],
                'status' => 'pending',
                'due_date' => now()->toDateString(),
            ]);

            ActionItem::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'type' => 'expired_membership',
                'severity' => 'info',
                'title' => 'Kiran expired',
                'reference_type' => 'member',
                'reference_id' => $this->otherMember->id,
                'metadata' => ['member_id' => $this->otherMember->id, 'phone' => '9876500002'],
                'status' => 'pending',
                'due_date' => now()->addDay()->toDateString(),
            ]);
        });
    }

    public function test_owner_sees_money_attendance_and_top_five_prioritized_work_within_query_budget(): void
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        $res = $this->actingAs($this->owner)->getJson('/api/today');

        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $res->assertOk()
            ->assertJsonPath('money.visible', true)
            ->assertJsonPath('money.in_total', 1700)
            ->assertJsonPath('money.by_method.cash', 500)
            ->assertJsonPath('money.by_method.upi', 1200)
            ->assertJsonPath('money.by_method.card', 0)
            ->assertJsonPath('money.by_method.bank_transfer', 0)
            ->assertJsonPath('money.by_method.online', 0)
            ->assertJsonPath('money.by_method.other', 0)
            ->assertJsonPath('money.expected_cash', 500)
            ->assertJsonPath('inside_now', 1)
            ->assertJsonPath('checkins_today', 2)
            ->assertJsonPath('work_total', 6)
            ->assertJsonPath('new_gym', false)
            ->assertJsonPath('setup.plans', 1)
            ->assertJsonPath('setup.members', 2)
            ->assertJsonPath('setup.qr', 1);

        $work = $res->json('work');
        $this->assertCount(5, $work);
        $this->assertSame('critical', $work[0]['severity']);
        $this->assertSame('take_fee', $work[1]['action'] === 'take_fee' ? 'take_fee' : $work[0]['action']);
        $this->assertLessThanOrEqual(10, count($queries), 'Expected <= 10 queries, got ' . count($queries));

        // Second hit within 30s uses per-user+branch cache
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($this->owner)->getJson('/api/today')->assertOk()->assertJsonPath('work_total', 6);
        $cachedQueries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertLessThanOrEqual(2, count($cachedQueries));
    }

    public function test_trainer_sees_only_assigned_member_items_and_no_money(): void
    {
        $res = $this->actingAs($this->trainer)->getJson('/api/today');

        $res->assertOk()
            ->assertJsonPath('money.visible', false)
            ->assertJsonPath('money.in_total', 0)
            ->assertJsonPath('work_total', 2);

        $types = collect($res->json('work'))->pluck('type')->all();
        $memberIds = collect($res->json('work'))->pluck('member_id')->unique()->all();

        $this->assertEqualsCanonicalizing(['absent_member', 'birthday_today'], $types);
        $this->assertSame([$this->assignedMember->id], $memberIds);
    }

    public function test_front_desk_sees_money_and_hides_leads_without_leads_view(): void
    {
        $res = $this->actingAs($this->frontDeskNoLeads)->getJson('/api/today');

        $res->assertOk()
            ->assertJsonPath('money.visible', true)
            ->assertJsonPath('money.in_total', 1700)
            ->assertJsonPath('work_total', 5);

        $types = collect($res->json('work'))->pluck('type')->all();
        $this->assertNotContains('lead_followup', $types);
    }

    public function test_other_gym_data_is_never_leaked_and_new_gym_returns_empty_work(): void
    {
        $otherGym = Gym::create([
            'name' => 'Rival Gym',
            'slug' => 'rival-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
        ]);

        $rivalOwner = null;
        CurrentGym::run($otherGym, function () use (&$rivalOwner, $otherGym) {
            $rivalBranch = Branch::create([
                'gym_id' => $otherGym->id,
                'name' => 'Rival Main',
                'code' => 'RMAIN',
                'is_primary' => true,
                'is_active' => true,
            ]);
            $rivalOwner = User::create([
                'gym_id' => $otherGym->id,
                'primary_branch_id' => $rivalBranch->id,
                'name' => 'Rival Owner',
                'email' => 'rival@gym.test',
                'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);
        });

        $res = $this->actingAs($rivalOwner)->getJson('/api/today');

        $res->assertOk()
            ->assertJsonPath('money.in_total', 0)
            ->assertJsonPath('inside_now', 0)
            ->assertJsonPath('checkins_today', 0)
            ->assertJsonPath('new_gym', true)
            ->assertJsonPath('work_total', 0)
            ->assertJsonCount(0, 'work');
    }

    public function test_member_role_cannot_access_today_endpoint(): void
    {
        $memberUser = User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'name' => 'Member Account',
            'email' => 'member@akhada.test',
            'password' => 'password123',
            'role' => User::ROLE_MEMBER,
            'is_active' => true,
        ]);

        $this->actingAs($memberUser)->getJson('/api/today')->assertStatus(403);
    }
}
