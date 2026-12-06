<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\SaasPlan;
use App\Models\User;
use App\Support\CurrentGym;
use App\Support\MemberPassToken;
use App\Support\ModuleRegistry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Phase 10: rotating member pass, desk result block, staff punch, kiosk PIN, visitor GST rule.
 */
class AttendanceScanTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gym;
    protected Gym $otherGym;
    protected Branch $branch;
    protected User $owner;
    protected User $frontDesk;
    protected Member $member;
    protected Member $otherMember;
    protected GymQrCode $qr;

    protected function setUp(): void
    {
        parent::setUp();
        $modules = array_keys(ModuleRegistry::all());
        $plan = SaasPlan::create([
            'name' => 'Pro', 'code' => 'pro', 'branch_limit' => 5, 'member_limit' => 1000,
            'price' => 999, 'interval' => 'month', 'features' => ['all'], 'modules' => $modules, 'is_active' => true,
        ]);

        [$this->gym, $this->branch, $this->owner, $this->member, $this->qr] = $this->makeGym('scan-gym', 'SCN-0001', $plan, $modules);
        [$this->otherGym, , , $this->otherMember] = $this->makeGym('other-gym', 'OTH-0001', $plan, $modules);

        $this->frontDesk = CurrentGym::run($this->gym, fn () => User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'name' => 'Desk Priya',
            'email' => 'desk@scan.test',
            'phone' => '9811100002',
            'password' => bcrypt('Password@123'),
            'role' => 'front_desk',
            'is_active' => true,
        ]));
    }

    private function makeGym(string $slug, string $code, SaasPlan $plan, array $modules): array
    {
        $gym = Gym::create([
            'name' => ucfirst($slug), 'slug' => $slug, 'saas_plan_id' => $plan->id,
            'subscription_expires_at' => now()->addYear(), 'status' => Gym::STATUS_ACTIVE,
            'modules' => $modules, 'settings' => ['visitor_pass_enabled' => true],
        ]);

        return CurrentGym::run($gym, function () use ($gym, $code) {
            $branch = Branch::create([
                'gym_id' => $gym->id, 'name' => 'Main', 'code' => 'MAIN', 'is_primary' => true, 'is_active' => true,
                'visitor_pass_enabled' => true, 'one_day_pass_price' => 200, 'one_day_pass_gst_rate' => 18,
            ]);
            $owner = User::create([
                'gym_id' => $gym->id, 'primary_branch_id' => $branch->id, 'name' => 'Owner ' . $gym->slug,
                'email' => 'owner@' . $gym->slug . '.test', 'phone' => '98' . random_int(10000000, 99999999),
                'password' => bcrypt('Password@123'), 'role' => 'gym_owner', 'is_active' => true,
            ]);
            $plan = MembershipPlan::create(['gym_id' => $gym->id, 'name' => 'Monthly', 'duration_days' => 30, 'price' => 1500, 'is_active' => true]);
            $member = Member::create([
                'gym_id' => $gym->id, 'primary_branch_id' => $branch->id, 'member_code' => $code,
                'first_name' => 'Rahul', 'last_name' => 'Patil', 'phone' => '97' . random_int(10000000, 99999999),
                'status' => 'active', 'outstanding_balance' => 0,
            ]);
            MemberMembership::create([
                'gym_id' => $gym->id, 'member_id' => $member->id, 'membership_plan_id' => $plan->id, 'branch_id' => $branch->id,
                'start_date' => now()->subDays(5)->toDateString(), 'end_date' => now()->addDays(20)->toDateString(),
                'price_paid' => 1500, 'status' => 'active',
            ]);
            $qr = GymQrCode::createUnique(gymId: $gym->id, branchId: $branch->id, userId: $owner->id, attributes: ['name' => 'Gate']);

            return [$gym, $branch, $owner, $member, $qr];
        });
    }

    private function headers(): array
    {
        return ['X-Branch-ID' => $this->branch->id];
    }

    public function test_pass_endpoint_returns_a_signed_token_for_staff_preview(): void
    {
        $res = $this->actingAs($this->owner)
            ->getJson('/api/member-portal/pass?member_id=' . $this->member->id, $this->headers())
            ->assertOk();

        $this->assertStringStartsWith('GP1.', $res->json('token'));
        $this->assertSame(60, $res->json('ttl_seconds'));
        $this->assertTrue($res->json('valid_today'));
        $check = MemberPassToken::verify($res->json('token'));
        $this->assertTrue($check['ok']);
        $this->assertSame($this->member->id, $check['member_id']);
    }

    public function test_valid_token_checks_in_and_returns_result_block(): void
    {
        $token = MemberPassToken::issue($this->member)['token'];

        $res = $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $token], $this->headers())
            ->assertCreated();

        $this->assertSame('ok', $res->json('result.state'));
        $this->assertFalse($res->json('result.needs_photo_check'));
        $this->assertSame('Rahul', $res->json('result.first_name'));
        $this->assertSame(1, CurrentGym::run($this->gym, fn () => AttendanceLog::where('member_id', $this->member->id)->count()));
    }

    public function test_expired_and_tampered_tokens_are_rejected(): void
    {
        $expired = MemberPassToken::issue($this->member, -5)['token'];
        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $expired], $this->headers())
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $token = MemberPassToken::issue($this->member)['token'];
        $tampered = substr($token, 0, -3) . (str_ends_with($token, 'AAA') ? 'BBB' : 'AAA');
        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $tampered], $this->headers())
            ->assertStatus(422);

        $this->assertSame(0, CurrentGym::run($this->gym, fn () => AttendanceLog::count()));
    }

    public function test_token_from_another_gym_is_rejected(): void
    {
        $foreign = MemberPassToken::issue($this->otherMember)['token'];

        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $foreign], $this->headers())
            ->assertStatus(422);
    }

    public function test_old_static_pass_still_works_but_asks_for_photo_check(): void
    {
        $res = $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/qr-check-in', ['qr_data' => 'MEM:SCN-0001'], $this->headers())
            ->assertCreated();

        $this->assertTrue($res->json('needs_photo_check'));
        $this->assertTrue($res->json('result.needs_photo_check'));
    }

    public function test_scanning_the_same_member_twice_creates_one_row(): void
    {
        $token = MemberPassToken::issue($this->member)['token'];
        $this->actingAs($this->frontDesk)->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $token], $this->headers())->assertCreated();
        $second = $this->actingAs($this->frontDesk)->postJson('/api/attendance/scan-member-pass', ['pass_payload' => $token], $this->headers())->assertOk();

        $this->assertSame('inside', $second->json('result.state'));
        $this->assertSame(1, CurrentGym::run($this->gym, fn () => AttendanceLog::where('member_id', $this->member->id)->count()));
    }

    public function test_offline_check_in_with_client_uuid_is_saved_once(): void
    {
        $uuid = (string) Str::uuid();
        $payload = ['member_id' => $this->member->id, 'method' => 'kiosk', 'client_uuid' => $uuid];
        $this->actingAs($this->frontDesk)->postJson('/api/attendance/check-in', $payload, $this->headers())->assertCreated();
        $this->actingAs($this->frontDesk)->postJson('/api/attendance/check-in', $payload, $this->headers())->assertOk();

        $this->assertSame(1, CurrentGym::run($this->gym, fn () => AttendanceLog::where('client_uuid', $uuid)->count()));
    }

    public function test_staff_punch_in_then_out_and_member_counts_exclude_staff(): void
    {
        $in = $this->actingAs($this->frontDesk)->postJson('/api/attendance/staff/punch', [], $this->headers())->assertCreated();
        $this->assertSame('in', $in->json('state'));

        $out = $this->actingAs($this->frontDesk)->postJson('/api/attendance/staff/punch', [], $this->headers())->assertOk();
        $this->assertSame('out', $out->json('state'));
        $this->assertNotNull($out->json('today.out'));

        // Exactly one staff row, invisible to member queries
        $staffRows = CurrentGym::run($this->gym, fn () => AttendanceLog::withoutGlobalScope(AttendanceLog::SCOPE_EXCLUDE_STAFF)->where('person_type', 'staff')->count());
        $this->assertSame(1, $staffRows);
        $this->assertSame(0, CurrentGym::run($this->gym, fn () => AttendanceLog::count()));

        $stats = $this->actingAs($this->owner)->getJson('/api/attendance/today-stats', $this->headers())->assertOk();
        $this->assertSame(0, $stats->json('total_check_ins'));

        $today = $this->actingAs($this->owner)->getJson('/api/attendance/staff/today', $this->headers())->assertOk();
        $this->assertSame(1, $today->json('present'));
    }

    public function test_staff_punch_with_gate_qr_of_own_branch(): void
    {
        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/staff/punch', ['qr_token' => $this->qr->token], $this->headers())
            ->assertCreated()
            ->assertJsonPath('today.method', 'staff_qr');

        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/staff/punch', ['qr_token' => 'not-a-real-token'], $this->headers())
            ->assertStatus(422);
    }

    public function test_front_desk_cannot_see_staff_list(): void
    {
        $this->actingAs($this->frontDesk)->getJson('/api/attendance/staff/today', $this->headers())->assertForbidden();
    }

    public function test_kiosk_pin_and_lock_after_five_wrong_tries(): void
    {
        $this->actingAs($this->frontDesk)->postJson('/api/attendance/kiosk/pin', ['pin' => '1234'], $this->headers())->assertForbidden();
        $this->actingAs($this->owner)->postJson('/api/attendance/kiosk/pin', ['pin' => '1234'], $this->headers())->assertOk();

        $this->assertArrayNotHasKey('kiosk_pin_hash', $this->gym->fresh()->toArray());

        $this->actingAs($this->frontDesk)->postJson('/api/attendance/kiosk/unlock', ['pin' => '1234'], $this->headers())->assertOk();

        for ($i = 0; $i < 5; $i++) {
            $this->actingAs($this->frontDesk)->postJson('/api/attendance/kiosk/unlock', ['pin' => '0000'], $this->headers())->assertStatus(422);
        }
        $this->actingAs($this->frontDesk)->postJson('/api/attendance/kiosk/unlock', ['pin' => '1234'], $this->headers())->assertStatus(429);
    }

    public function test_resolve_pass_finds_member_without_checking_in(): void
    {
        $token = MemberPassToken::issue($this->member)['token'];

        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/resolve-pass', ['pass_payload' => $token], $this->headers())
            ->assertOk()
            ->assertJsonPath('member.id', $this->member->id)
            ->assertJsonPath('needs_photo_check', false);

        $this->assertSame(0, CurrentGym::run($this->gym, fn () => AttendanceLog::count()));

        $foreign = MemberPassToken::issue($this->otherMember)['token'];
        $this->actingAs($this->frontDesk)
            ->postJson('/api/attendance/resolve-pass', ['pass_payload' => $foreign], $this->headers())
            ->assertStatus(422);
    }

    public function test_visitor_pass_has_no_gst_unless_gym_enabled_it(): void
    {
        $pricing = app(\App\Services\VisitorPassService::class)->getPassPricing($this->branch->fresh());
        $this->assertEquals(0, $pricing['gst_amount']);
        $this->assertEquals(200, $pricing['total_amount']);

        $this->gym->update(['settings' => ['visitor_pass_enabled' => true, 'gst_enabled' => true, 'gst_rate' => 5]]);
        $pricing = app(\App\Services\VisitorPassService::class)->getPassPricing($this->branch->fresh());
        $this->assertEquals(10, $pricing['gst_amount']);
        $this->assertEquals(210, $pricing['total_amount']);
    }
}
