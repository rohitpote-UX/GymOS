<?php

namespace Tests\Feature;

use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MemberMembershipFreeze;
use App\Models\MembershipPlan;
use App\Models\User;
use App\Services\WorklistService;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class LifecycleAutomationTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gymA;
    protected Gym $gymB;
    protected Branch $branchA;
    protected Branch $branchB;
    protected User $ownerA;
    protected MembershipPlan $planA;
    protected MembershipPlan $planB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gymA = Gym::create([
            'name' => 'Alpha Fitness',
            'slug' => 'alpha-fit',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['attendance', 'finance', 'leads_crm'],
        ]);

        $this->gymB = Gym::create([
            'name' => 'Beta Fitness',
            'slug' => 'beta-fit',
            'currency' => 'INR',
            'status' => Gym::STATUS_TRIAL,
            'modules' => ['attendance', 'finance', 'leads_crm'],
        ]);

        CurrentGym::run($this->gymA, function () {
            $this->branchA = Branch::create([
                'gym_id' => $this->gymA->id,
                'name' => 'Alpha Main',
                'code' => 'ALP1',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->ownerA = User::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'name' => 'Alpha Owner',
                'email' => 'owner@alpha.test',
                'phone' => '9800010001',
                'password' => bcrypt('secret123'),
                'role' => 'gym_owner',
                'is_active' => true,
            ]);

            $this->planA = MembershipPlan::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'name' => 'Monthly Standard',
                'price' => 1500,
                'duration_days' => 30,
                'max_freeze_days' => 15,
                'category' => 'monthly',
                'is_active' => true,
            ]);
        });

        CurrentGym::run($this->gymB, function () {
            $this->branchB = Branch::create([
                'gym_id' => $this->gymB->id,
                'name' => 'Beta Main',
                'code' => 'BET1',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->planB = MembershipPlan::create([
                'gym_id' => $this->gymB->id,
                'branch_id' => $this->branchB->id,
                'name' => 'Beta Monthly',
                'price' => 1200,
                'duration_days' => 30,
                'max_freeze_days' => 15,
                'category' => 'monthly',
                'is_active' => true,
            ]);
        });
    }

    public function test_end_date_for_is_inclusive_of_start_day(): void
    {
        $endDate = MemberMembership::endDateFor(Carbon::parse('2026-01-01'), 30);
        $this->assertSame('2026-01-30', $endDate->toDateString());

        $this->travelTo(Carbon::parse('2026-01-01 09:00:00', 'Asia/Kolkata'));
        $res = $this->actingAs($this->ownerA)->postJson('/api/members', [
            'first_name' => 'Kiran',
            'last_name' => 'Desai',
            'phone' => '9812345678',
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1500,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $memberId = $res->json('id');
        $membership = MemberMembership::withoutGlobalScopes()->where('member_id', $memberId)->firstOrFail();
        $this->assertSame('2026-01-30', $membership->end_date->toDateString());
    }

    public function test_valid_on_start_day_and_last_day_and_refused_day_after_with_override_support(): void
    {
        $qr = GymQrCode::createUnique($this->gymA->id, $this->branchA->id, $this->ownerA->id);

        $member = null;
        CurrentGym::run($this->gymA, function () use (&$member) {
            $member = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-101',
                'first_name' => 'Suresh',
                'last_name' => 'Mane',
                'phone' => '9822110011',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $member->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-01',
                'end_date' => '2026-01-30',
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        // Start day: valid
        $this->travelTo(Carbon::parse('2026-01-01 07:00:00', 'Asia/Kolkata'));
        $this->actingAs($this->ownerA)->postJson('/api/attendance/check-in', [
            'member_id' => $member->id,
        ])->assertStatus(201);

        // Last day (2026-01-30 22:30 IST): still valid across self check-in, staff check-in, and scanner
        $this->travelTo(Carbon::parse('2026-01-30 22:30:00', 'Asia/Kolkata'));
        $verifyLast = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822110011',
        ])->assertStatus(200)
            ->assertJsonPath('last_day', true)
            ->assertJsonPath('member.days_left', 0)
            ->assertJsonPath('message', 'Today is the last day of your membership.');

        $this->postJson('/api/self-check-in/confirm', [
            'token' => $qr->token,
            'confirmation_token' => $verifyLast->json('confirmation_token'),
        ])->assertStatus(201);

        // Day after (2026-01-31): refused across all paths unless overridden by staff
        $this->travelTo(Carbon::parse('2026-01-31 08:00:00', 'Asia/Kolkata'));
        $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822110011',
        ])->assertStatus(422);

        $this->actingAs($this->ownerA)->postJson('/api/attendance/check-in', [
            'member_id' => $member->id,
        ])->assertStatus(422)
            ->assertJsonPath('reason', 'expired')
            ->assertJsonPath('first_name', 'Suresh');

        $this->actingAs($this->ownerA)->postJson('/api/attendance/qr-check-in', [
            'qr_data' => $member->member_code,
        ])->assertStatus(422)
            ->assertJsonPath('reason', 'expired')
            ->assertJsonPath('first_name', 'Suresh');

        $this->actingAs($this->ownerA)->postJson('/api/attendance/scan-member-pass', [
            'pass_payload' => $member->member_code,
        ])->assertStatus(422)
            ->assertJsonPath('reason', 'expired')
            ->assertJsonPath('first_name', 'Suresh');

        // Staff override with reason_note succeeds and logs audit event
        $this->actingAs($this->ownerA)->postJson('/api/attendance/scan-member-pass', [
            'pass_payload' => $member->member_code,
            'override' => true,
            'reason_note' => 'Member promised to pay evening',
        ])->assertStatus(201);

        $this->assertTrue(AuditLog::withoutGlobalScopes()
            ->where('gym_id', $this->gymA->id)
            ->where('event', 'attendance.override')
            ->exists());
    }

    public function test_future_dated_renewal_does_not_make_today_valid_and_keeps_current_active(): void
    {
        $this->travelTo(Carbon::parse('2026-01-15 10:00:00', 'Asia/Kolkata'));
        $qr = GymQrCode::createUnique($this->gymA->id, $this->branchA->id, $this->ownerA->id);

        $both = null;
        $futureOnly = null;
        CurrentGym::run($this->gymA, function () use (&$both, &$futureOnly) {
            $both = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-BOTH',
                'first_name' => 'Amit',
                'last_name' => 'More',
                'phone' => '9822200001',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $both->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-01',
                'end_date' => '2026-01-30',
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $both->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-31',
                'end_date' => '2026-03-01',
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            $futureOnly = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-FUT',
                'first_name' => 'Neha',
                'last_name' => 'Pawar',
                'phone' => '9822200002',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $futureOnly->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-20',
                'end_date' => '2026-02-18',
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        CurrentGym::run($this->gymA, function () use ($both, $futureOnly) {
            $this->assertSame('2026-01-30', $both->activeMembership->end_date->toDateString());
            $this->assertSame('2026-01-31', $both->nextMembership->start_date->toDateString());
            $this->assertNull($futureOnly->activeMembership);
        });

        $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822200002',
        ])->assertStatus(422);

        $this->actingAs($this->ownerA)->postJson('/api/attendance/check-in', [
            'member_id' => $futureOnly->id,
        ])->assertStatus(422)
            ->assertJsonPath('reason', 'not_started');
    }

    public function test_ist_early_morning_checkin_and_midnight_boundary(): void
    {
        $this->assertSame('Asia/Kolkata', config('app.timezone'));

        $qr = GymQrCode::createUnique($this->gymA->id, $this->branchA->id, $this->ownerA->id);

        CurrentGym::run($this->gymA, function () {
            $member = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-IST',
                'first_name' => 'Prasad',
                'last_name' => 'Jadhav',
                'phone' => '9822300001',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $member->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-02-01',
                'end_date' => '2026-03-02',
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        // 04:30 AM IST (23:00 UTC previous day): check-in date must be today in IST
        $this->travelTo(Carbon::parse('2026-02-10 04:30:00', 'Asia/Kolkata'));
        $verifyMorning = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822300001',
        ])->assertStatus(200);

        $this->postJson('/api/self-check-in/confirm', [
            'token' => $qr->token,
            'confirmation_token' => $verifyMorning->json('confirmation_token'),
        ])->assertStatus(201)->assertJsonPath('check_in_date', '2026-02-10');

        // 23:59 IST -> 00:01 IST next day must allow a fresh check-in
        $this->travelTo(Carbon::parse('2026-02-11 23:59:00', 'Asia/Kolkata'));
        $verifyNight = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822300001',
        ])->assertStatus(200);
        $this->postJson('/api/self-check-in/confirm', [
            'token' => $qr->token,
            'confirmation_token' => $verifyNight->json('confirmation_token'),
        ])->assertStatus(201)->assertJsonPath('check_in_date', '2026-02-11');

        $this->travelTo(Carbon::parse('2026-02-12 00:01:00', 'Asia/Kolkata'));
        $verifyAfterMidnight = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $qr->token,
            'phone' => '9822300001',
        ])->assertStatus(200);
        $this->assertNull($verifyAfterMidnight->json('already_checked_in'));

        $this->postJson('/api/self-check-in/confirm', [
            'token' => $qr->token,
            'confirmation_token' => $verifyAfterMidnight->json('confirmation_token'),
        ])->assertStatus(201)->assertJsonPath('check_in_date', '2026-02-12');
    }

    public function test_expire_memberships_command_runs_for_both_gyms_and_ignores_inactive_members(): void
    {
        $this->travelTo(Carbon::parse('2026-02-20 00:05:00', 'Asia/Kolkata'));

        CurrentGym::run($this->gymA, function () {
            $past = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-EXP',
                'first_name' => 'Vikram',
                'last_name' => 'Rao',
                'phone' => '9811100001',
                'status' => 'active',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $past->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-01',
                'end_date' => '2026-02-19',
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            $inactive = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-INACT',
                'first_name' => 'Meena',
                'last_name' => 'Kulkarni',
                'phone' => '9811100002',
                'status' => 'inactive',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $inactive->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-01-01',
                'end_date' => '2026-02-15',
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            $prepaid = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ALP-PRE',
                'first_name' => 'Riya',
                'last_name' => 'Sen',
                'phone' => '9811100003',
                'status' => 'expired',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $prepaid->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-02-25',
                'end_date' => '2026-03-26',
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        CurrentGym::run($this->gymB, function () {
            $pastB = Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'BET-EXP',
                'first_name' => 'Sonia',
                'last_name' => 'Verma',
                'phone' => '9822200099',
                'status' => 'active',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymB->id,
                'branch_id' => $this->branchB->id,
                'member_id' => $pastB->id,
                'membership_plan_id' => $this->planB->id,
                'start_date' => '2026-01-10',
                'end_date' => '2026-02-18',
                'status' => 'active',
                'price_paid' => 1200,
            ]);
        });

        $this->artisan('gym:expire-memberships')->assertExitCode(0);

        $this->assertSame('expired', Member::withoutGlobalScopes()->where('member_code', 'ALP-EXP')->firstOrFail()->status);
        $this->assertSame('inactive', Member::withoutGlobalScopes()->where('member_code', 'ALP-INACT')->firstOrFail()->status);
        $this->assertSame('active', Member::withoutGlobalScopes()->where('member_code', 'ALP-PRE')->firstOrFail()->status);
        $this->assertSame('expired', Member::withoutGlobalScopes()->where('member_code', 'BET-EXP')->firstOrFail()->status);
    }

    public function test_freeze_ten_days_auto_ends_on_day_11_manual_unfreeze_and_cap(): void
    {
        $this->travelTo(Carbon::parse('2026-03-01 09:00:00', 'Asia/Kolkata'));

        $subAuto = null;
        $subManual = null;
        $subCapped = null;

        CurrentGym::run($this->gymA, function () use (&$subAuto, &$subManual) {
            $m1 = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'FRZ-1',
                'first_name' => 'Ajay',
                'last_name' => 'Kale',
                'phone' => '9844400001',
                'status' => 'active',
            ]);
            $subAuto = MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m1->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-02-15',
                'end_date' => '2026-03-16',
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            $m2 = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'FRZ-2',
                'first_name' => 'Pooja',
                'last_name' => 'Bhosale',
                'phone' => '9844400002',
                'status' => 'active',
            ]);
            $subManual = MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m2->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-02-15',
                'end_date' => '2026-03-16',
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        CurrentGym::run($this->gymB, function () use (&$subCapped) {
            $mB = Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'FRZ-CAP',
                'first_name' => 'Rohan',
                'last_name' => 'Nair',
                'phone' => '9844400003',
                'status' => 'active',
            ]);
            $subCapped = MemberMembership::create([
                'gym_id' => $this->gymB->id,
                'branch_id' => $this->branchB->id,
                'member_id' => $mB->id,
                'membership_plan_id' => $this->planB->id, // max_freeze_days = 15
                'start_date' => '2026-02-01',
                'end_date' => '2026-03-15',
                'status' => 'active',
                'freeze_days_used' => 12,
                'price_paid' => 1200,
            ]);
        });

        // Freeze subAuto & subManual for 10 days
        $this->actingAs($this->ownerA)->postJson("/api/member-memberships/{$subAuto->id}/freeze", [
            'freeze_days' => 10,
            'reason' => 'Exam travel',
        ])->assertStatus(200);
        $this->assertSame('2026-03-10', $subAuto->fresh()->freeze_end_date->toDateString());

        $this->actingAs($this->ownerA)->postJson("/api/member-memberships/{$subManual->id}/freeze", [
            'freeze_days' => 10,
            'reason' => 'Vacation',
        ])->assertStatus(200);

        // Manual unfreeze after 3 days -> extends end_date by 3 days (2026-03-16 + 3 = 2026-03-19)
        $this->travelTo(Carbon::parse('2026-03-04 10:00:00', 'Asia/Kolkata'));
        $this->actingAs($this->ownerA)->postJson("/api/member-memberships/{$subManual->id}/unfreeze")
            ->assertStatus(200);
        $this->assertSame('active', $subManual->fresh()->status);
        $this->assertSame('2026-03-19', $subManual->fresh()->end_date->toDateString());

        // On day 10 (2026-03-10): nightly job must NOT unfreeze yet
        $this->travelTo(Carbon::parse('2026-03-10 00:10:00', 'Asia/Kolkata'));
        $this->artisan('gym:end-freezes')->assertExitCode(0);
        $this->assertSame('frozen', $subAuto->fresh()->status);

        // Freeze subCapped directly at DB level with 10 elapsed days & max cap 15 (12 already used => cap at +3)
        CurrentGym::run($this->gymB, function () use ($subCapped) {
            $subCapped->update([
                'status' => 'frozen',
                'freeze_start_date' => '2026-03-01',
                'freeze_end_date' => '2026-03-10',
            ]);
            MemberMembershipFreeze::create([
                'gym_id' => $this->gymB->id,
                'member_membership_id' => $subCapped->id,
                'freeze_date' => '2026-03-01',
                'days' => 10,
                'reason' => 'Injury',
            ]);
        });

        // Day 11 (2026-03-11): nightly job ends both freezes across both gyms
        $this->travelTo(Carbon::parse('2026-03-11 00:10:00', 'Asia/Kolkata'));
        $this->artisan('gym:end-freezes')->assertExitCode(0);

        $subAutoFresh = $subAuto->fresh();
        $this->assertSame('active', $subAutoFresh->status);
        $this->assertSame('2026-03-26', $subAutoFresh->end_date->toDateString()); // 2026-03-16 + 10
        $this->assertSame(10, $subAutoFresh->freeze_days_used);

        $subCappedFresh = $subCapped->fresh();
        $this->assertSame('active', $subCappedFresh->status);
        $this->assertSame(15, $subCappedFresh->freeze_days_used); // capped at max_freeze_days=15
        $this->assertSame('2026-03-18', $subCappedFresh->end_date->toDateString()); // 2026-03-15 + 3
    }

    public function test_build_worklist_two_gyms_all_types_idempotent_and_auto_resolves(): void
    {
        $this->travelTo(Carbon::parse('2026-05-15 06:00:00', 'Asia/Kolkata'));

        $expiringMember = null;
        $overdueInvoice = null;
        $customItem = null;
        $memberB = null;

        CurrentGym::run($this->gymA, function () use (&$expiringMember, &$overdueInvoice, &$customItem) {
            // 1. expiring_membership (ends in 3 days, 2026-05-18)
            $expiringMember = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'WL-EXP-SOON',
                'first_name' => 'Komal',
                'last_name' => 'Gadge',
                'phone' => '9855500001',
                'status' => 'active',
                'joined_date' => '2026-05-14',
            ]);
            // Bought on its start date, not "just now", so the 04A double-sale guard (120 s) does not apply to the renewal below
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $expiringMember->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-04-19',
                'end_date' => '2026-05-18',
                'status' => 'active',
                'price_paid' => 1500,
            ])->forceFill(['created_at' => '2026-04-19 10:00:00'])->saveQuietly();
            AttendanceLog::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $expiringMember->id,
                'check_in_at' => now()->subDays(1),
                'method' => 'front_desk',
            ]);

            // 2. expired_membership (4 days ago -> critical)
            $expiredMember = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'WL-EXPIRED',
                'first_name' => 'Nitin',
                'last_name' => 'Patel',
                'phone' => '9855500002',
                'status' => 'expired',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $expiredMember->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-04-12',
                'end_date' => '2026-05-11',
                'status' => 'expired',
                'price_paid' => 1500,
            ]);

            // 3. absent_member + 5. birthday_today + 4. dues_overdue
            $absentBirthdayDueMember = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'WL-ABS-BDAY',
                'first_name' => 'Sneha',
                'last_name' => 'Joshi',
                'phone' => '9855500003',
                'dob' => '1997-05-15',
                'joined_date' => '2026-04-01',
                'status' => 'active',
            ]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $absentBirthdayDueMember->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => '2026-05-01',
                'end_date' => '2026-05-30',
                'status' => 'active',
                'price_paid' => 500,
            ]);
            AttendanceLog::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $absentBirthdayDueMember->id,
                'check_in_at' => '2026-05-07 08:00:00',
                'method' => 'front_desk',
            ]);
            $overdueInvoice = Invoice::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $absentBirthdayDueMember->id,
                'invoice_number' => 'INV-WL-1',
                'invoice_date' => '2026-05-01',
                'due_date' => '2026-05-10',
                'subtotal' => 1500,
                'discount_amount' => 0,
                'tax_amount' => 0,
                'total_amount' => 1500,
                'paid_amount' => 500,
                'balance_due' => 1000,
                'status' => 'overdue',
            ]);

            // 6. lead_followup
            Lead::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'name' => 'Ankit Prospect',
                'phone' => '9855500004',
                'status' => 'new',
                'followup_date' => '2026-05-15',
            ]);

            // Manual item must never be closed by WorklistService
            $customItem = ActionItem::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'type' => 'custom_followup',
                'severity' => 'info',
                'title' => 'Call AC technician',
                'status' => 'pending',
            ]);
        });

        CurrentGym::run($this->gymB, function () use (&$memberB) {
            $memberB = Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'BET-BDAY',
                'first_name' => 'SecretBetaName',
                'last_name' => 'User',
                'phone' => '9866600001',
                'dob' => '1995-05-15',
                'status' => 'active',
            ]);
        });

        $this->artisan('gym:build-worklist')->assertExitCode(0);

        foreach (WorklistService::MANAGED_TYPES as $type) {
            $this->assertTrue(
                ActionItem::withoutGlobalScopes()
                    ->where('gym_id', $this->gymA->id)
                    ->where('type', $type)
                    ->where('status', 'pending')
                    ->exists(),
                "Expected worklist item of type {$type} in Gym A"
            );
        }

        // Running twice must not create duplicates
        $countAfterFirst = ActionItem::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->count();
        $this->artisan('gym:build-worklist')->assertExitCode(0);
        $this->assertSame($countAfterFirst, ActionItem::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->count());

        // Cross-tenant privacy: Gym A items never mention Gym B member
        $gymATitles = ActionItem::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->pluck('title')->implode(' ');
        $this->assertStringNotContainsString('SecretBetaName', $gymATitles);
        $this->assertTrue(
            ActionItem::withoutGlobalScopes()
                ->where('gym_id', $this->gymB->id)
                ->where('type', 'birthday_today')
                ->where('reference_id', $memberB->id)
                ->exists()
        );

        // Renewing resolves expiring_membership; settling due resolves dues_overdue
        $this->actingAs($this->ownerA)->postJson('/api/memberships/renew', [
            'member_id' => $expiringMember->id,
            'membership_plan_id' => $this->planA->id,
            'paid_amount' => 1500,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $this->actingAs($this->ownerA)->postJson("/api/pending-payments/{$overdueInvoice->id}/collect", [
            'amount' => 1000,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        $this->artisan('gym:build-worklist')->assertExitCode(0);

        $this->assertSame(
            'resolved',
            ActionItem::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->where('type', 'expiring_membership')->firstOrFail()->status
        );
        $this->assertSame(
            'resolved',
            ActionItem::withoutGlobalScopes()->where('gym_id', $this->gymA->id)->where('type', 'dues_overdue')->firstOrFail()->status
        );
        $this->assertSame('pending', $customItem->fresh()->status);
    }

    public function test_one_failing_gym_does_not_stop_next_gym(): void
    {
        $this->travelTo(Carbon::parse('2026-06-10 06:00:00', 'Asia/Kolkata'));

        CurrentGym::run($this->gymB, function () {
            Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'BET-OK',
                'first_name' => 'Gauri',
                'last_name' => 'Kamble',
                'phone' => '9877700001',
                'dob' => '1998-06-10',
                'status' => 'active',
            ]);
        });

        $gymAId = $this->gymA->id;
        $realService = new WorklistService();

        $this->app->bind(WorklistService::class, function () use ($gymAId, $realService) {
            return new class($gymAId, $realService) extends WorklistService {
                public function __construct(
                    private int $brokenGymId,
                    private WorklistService $inner
                ) {
                }

                public function build(Gym $gym, ?\Carbon\CarbonInterface $asOf = null): array
                {
                    if ($gym->id === $this->brokenGymId) {
                        throw new \RuntimeException('Simulated Gym A failure');
                    }

                    return $this->inner->build($gym, $asOf);
                }
            };
        });

        $this->artisan('gym:build-worklist')->assertExitCode(0);

        $this->assertTrue(
            ActionItem::withoutGlobalScopes()
                ->where('gym_id', $this->gymB->id)
                ->where('type', 'birthday_today')
                ->where('status', 'pending')
                ->exists()
        );
    }

    public function test_close_open_attendance_and_utc_shift_command(): void
    {
        $this->travelTo(Carbon::parse('2026-07-02 00:15:00', 'Asia/Kolkata'));

        $yesterdayLogA = null;
        $todayLogA = null;
        $yesterdayLogB = null;

        CurrentGym::run($this->gymA, function () use (&$yesterdayLogA, &$todayLogA) {
            $m = Member::create([
                'gym_id' => $this->gymA->id,
                'primary_branch_id' => $this->branchA->id,
                'member_code' => 'ATT-A',
                'first_name' => 'Omkar',
                'last_name' => 'Shinde',
                'phone' => '9888800001',
                'status' => 'active',
            ]);
            $yesterdayLogA = AttendanceLog::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m->id,
                'check_in_at' => '2026-07-01 07:30:00',
                'method' => 'front_desk',
            ]);
            $todayLogA = AttendanceLog::create([
                'gym_id' => $this->gymA->id,
                'branch_id' => $this->branchA->id,
                'member_id' => $m->id,
                'check_in_at' => '2026-07-02 00:05:00',
                'method' => 'qr_scan',
            ]);
        });

        CurrentGym::run($this->gymB, function () use (&$yesterdayLogB) {
            $mB = Member::create([
                'gym_id' => $this->gymB->id,
                'primary_branch_id' => $this->branchB->id,
                'member_code' => 'ATT-B',
                'first_name' => 'Tanvi',
                'last_name' => 'Gokhale',
                'phone' => '9888800002',
                'status' => 'active',
            ]);
            $yesterdayLogB = AttendanceLog::create([
                'gym_id' => $this->gymB->id,
                'branch_id' => $this->branchB->id,
                'member_id' => $mB->id,
                'check_in_at' => '2026-07-01 18:15:00',
                'method' => 'turnstile_qr',
            ]);
        });

        $this->artisan('gym:close-open-attendance')->assertExitCode(0);

        $this->assertSame('2026-07-01 23:59:59', $yesterdayLogA->fresh()->check_out_at->format('Y-m-d H:i:s'));
        $this->assertSame('Auto check-out', $yesterdayLogA->fresh()->notes);
        $this->assertNull($todayLogA->fresh()->check_out_at);
        $this->assertSame('2026-07-01 23:59:59', $yesterdayLogB->fresh()->check_out_at->format('Y-m-d H:i:s'));

        // Dry run of UTC->IST shift leaves datetime untouched; --apply shifts +5:30
        $this->artisan('app:shift-utc-to-ist')->assertExitCode(0);
        $beforeApply = DB::table('attendance_logs')->where('id', $todayLogA->id)->value('check_in_at');
        $this->assertStringStartsWith('2026-07-02 00:05:00', (string) $beforeApply);

        $this->artisan('app:shift-utc-to-ist --apply')->assertExitCode(0);
        $afterApply = DB::table('attendance_logs')->where('id', $todayLogA->id)->value('check_in_at');
        $this->assertStringStartsWith('2026-07-02 05:35:00', (string) $afterApply);
    }
}
