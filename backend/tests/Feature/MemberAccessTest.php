<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberDietPlan;
use App\Models\MemberWorkoutPlan;
use App\Models\MembershipPlan;
use App\Models\SupportTicket;
use App\Models\User;
use App\Services\MembershipSaleService;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MemberAccessTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Gym $otherGym;
    private Branch $branch;
    private Branch $otherBranch;
    private User $owner;
    private User $frontDesk;
    private User $trainer;
    private MembershipPlan $plan;
    private Member $memberA;
    private Member $memberB;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->gym = Gym::create([
            'name' => 'Iron Akhada',
            'slug' => 'iron-akhada',
            'phone' => '9822001100',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance', 'leads_crm'],
            'settings' => [
                'upi_id' => 'akhada@okaxis',
                'upi_payee_name' => 'Iron Akhada',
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
                'name' => 'Owner One',
                'email' => 'owner@akhada.test',
                'phone' => '9911001100',
                'password' => 'ownerPass123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);

            $this->frontDesk = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Desk One',
                'email' => 'desk@akhada.test',
                'phone' => '9911001101',
                'password' => 'deskPass123',
                'role' => User::ROLE_FRONT_DESK,
                'is_active' => true,
            ]);

            $this->trainer = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Coach Vik',
                'email' => 'trainer@akhada.test',
                'phone' => '9911001102',
                'password' => 'trainerPass123',
                'role' => User::ROLE_TRAINER,
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'name' => 'Monthly Pack',
                'duration_days' => 30,
                'price' => 1500,
                'is_active' => true,
            ]);

            $this->memberA = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'assigned_trainer_id' => $this->trainer->id,
                'member_code' => 'MEM-0001',
                'first_name' => 'Rahul',
                'last_name' => 'Patil',
                'phone' => '9876543210',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);

            $this->memberB = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-0002',
                'first_name' => 'Sneha',
                'last_name' => 'Kulkarni',
                'phone' => '9876500002',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });

        $this->otherGym = Gym::create([
            'name' => 'Shakti Fitness',
            'slug' => 'shakti-fitness',
            'phone' => '9822009999',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance'],
        ]);

        CurrentGym::run($this->otherGym, function () {
            $this->otherBranch = Branch::create([
                'gym_id' => $this->otherGym->id,
                'name' => 'Shakti Main',
                'code' => 'SHK',
                'is_primary' => true,
                'is_active' => true,
            ]);
        });
    }

    public function test_app_access_link_permissions_single_use_and_expiry(): void
    {
        // Trainer lacks members.manage -> 403
        Sanctum::actingAs($this->trainer);
        $this->postJson("/api/members/{$this->memberA->id}/app-access")
            ->assertStatus(403);

        // Front desk has members.manage -> 201
        Sanctum::actingAs($this->frontDesk);
        $res = $this->postJson("/api/members/{$this->memberA->id}/app-access", ['language' => 'mr'])
            ->assertStatus(201)
            ->assertJsonStructure(['url', 'expires_at', 'message']);

        $url = $res->json('url');
        $token = basename(parse_url($url, PHP_URL_PATH));
        $this->assertStringContainsString('4 अंकी', $res->json('message'));

        // Raw token never stored in member_access_links
        $this->assertDatabaseMissing('member_access_links', ['token_hash' => $token]);
        $this->assertDatabaseHas('member_access_links', ['token_hash' => hash('sha256', $token)]);

        // Unauthenticated GET token succeeds
        $this->app['auth']->forgetGuards();
        CurrentGym::clear();

        $this->getJson("/api/member-access/{$token}")
            ->assertOk()
            ->assertJson([
                'gym_name' => 'Iron Akhada',
                'first_name' => 'Rahul',
                'needs_pin' => true,
            ]);

        // Set valid PIN -> marks used, second use fails 410
        $consume = $this->postJson("/api/member-access/{$token}", [
            'pin' => '4829',
            'pin_confirmation' => '4829',
        ])->assertOk()
            ->assertJsonStructure(['token', 'user' => ['id', 'role']]);

        $this->assertSame('member', $consume->json('user.role'));

        $this->getJson("/api/member-access/{$token}")->assertStatus(410);
        $this->postJson("/api/member-access/{$token}", [
            'pin' => '5937',
            'pin_confirmation' => '5937',
        ])->assertStatus(410);

        // Fresh link expired after 49 hours -> 410
        Sanctum::actingAs($this->frontDesk);
        $res2 = $this->postJson("/api/members/{$this->memberB->id}/app-access")->assertStatus(201);
        $token2 = basename(parse_url($res2->json('url'), PHP_URL_PATH));

        $this->travel(49)->hours();
        $this->app['auth']->forgetGuards();
        CurrentGym::clear();
        $this->getJson("/api/member-access/{$token2}")->assertStatus(410);
    }

    public function test_weak_pins_rejected_and_five_wrong_attempts_lock_phone_across_ips(): void
    {
        Sanctum::actingAs($this->frontDesk);
        $res = $this->postJson("/api/members/{$this->memberA->id}/app-access")->assertStatus(201);
        $token = basename(parse_url($res->json('url'), PHP_URL_PATH));

        $this->app['auth']->forgetGuards();
        CurrentGym::clear();

        foreach (['0000', '1111', '1234'] as $weak) {
            $this->postJson("/api/member-access/{$token}", [
                'pin' => $weak,
                'pin_confirmation' => $weak,
            ])->assertStatus(422)->assertJsonValidationErrors(['pin']);
        }

        $this->postJson("/api/member-access/{$token}", [
            'pin' => '2580',
            'pin_confirmation' => '2580',
        ])->assertOk();

        // Valid login succeeds
        $this->postJson('/api/member-login', [
            'phone' => '9876543210',
            'pin' => '2580',
        ])->assertOk()->assertJsonPath('user.role', 'member');

        // 5 wrong attempts from varying IPs lock the phone
        for ($i = 1; $i <= 4; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/member-login', [
                    'phone' => '9876543210',
                    'pin' => '9911',
                ])->assertStatus(422);
        }

        // 5th failure hits 429
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5'])
            ->postJson('/api/member-login', [
                'phone' => '9876543210',
                'pin' => '9911',
            ])->assertStatus(429);

        // Even a 6th request with right PIN from another IP is locked out for 15 min
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])
            ->postJson('/api/member-login', [
                'phone' => '9876543210',
                'pin' => '2580',
            ])->assertStatus(429);
    }

    public function test_shared_phone_across_gyms_returns_choose_list_and_validates_choice_id(): void
    {
        $memberOtherGym = CurrentGym::run($this->otherGym, function () {
            return Member::create([
                'gym_id' => $this->otherGym->id,
                'primary_branch_id' => $this->otherBranch->id,
                'member_code' => 'SHK-0001',
                'first_name' => 'Rahul',
                'phone' => '9876543210',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });

        User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'member_id' => $this->memberA->id,
            'name' => 'Rahul One',
            'email' => 'm1@member.local',
            'phone' => '9876543210',
            'password' => Str::random(24),
            'pin_hash' => bcrypt('2580'),
            'role' => User::ROLE_MEMBER,
            'is_active' => true,
        ]);

        User::create([
            'gym_id' => $this->otherGym->id,
            'primary_branch_id' => $this->otherBranch->id,
            'member_id' => $memberOtherGym->id,
            'name' => 'Rahul Two',
            'email' => 'm2@member.local',
            'phone' => '9876543210',
            'password' => Str::random(24),
            'pin_hash' => bcrypt('2580'),
            'role' => User::ROLE_MEMBER,
            'is_active' => true,
        ]);

        $res = $this->postJson('/api/member-login', [
            'phone' => '9876543210',
            'pin' => '2580',
        ])->assertOk()
            ->assertJsonCount(2, 'choose');

        $secondChoice = collect($res->json('choose'))->firstWhere('gym_name', 'Shakti Fitness');
        $this->assertNotNull($secondChoice);

        // Tampered choice_id fails 422
        $this->postJson('/api/member-login', [
            'phone' => '9876543210',
            'pin' => '2580',
            'choice_id' => $secondChoice['choice_id'] . 'broken',
        ])->assertStatus(422);

        // Valid choice_id logs into Shakti Fitness
        $this->postJson('/api/member-login', [
            'phone' => '9876543210',
            'pin' => '2580',
            'choice_id' => $secondChoice['choice_id'],
        ])->assertOk()
            ->assertJsonPath('user.gym.name', 'Shakti Fitness');
    }

    public function test_member_isolation_and_staff_shared_phone_login(): void
    {
        $memberUserA = User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'member_id' => $this->memberA->id,
            'name' => 'Rahul',
            'email' => 'ra@member.local',
            'phone' => '9876543210',
            'password' => Str::random(24),
            'pin_hash' => bcrypt('2580'),
            'role' => User::ROLE_MEMBER,
            'is_active' => true,
        ]);

        // Spoofing ?member_id=B still only returns Member A across portal endpoints
        Sanctum::actingAs($memberUserA);
        $this->getJson("/api/member-portal/profile?member_id={$this->memberB->id}")
            ->assertOk()
            ->assertJsonPath('member.id', $this->memberA->id);

        $this->getJson("/api/member-portal/payments?member_id={$this->memberB->id}")
            ->assertOk();

        $passRes = $this->getJson("/api/member-portal/pass?member_id={$this->memberB->id}")
            ->assertOk();
        $this->assertSame('MEM-0001', $passRes->json('member.member_code'));

        $this->getJson("/api/member-portal/my-progress?member_id={$this->memberB->id}")
            ->assertOk();

        // Staff endpoints reject members with 403
        $this->getJson('/api/members')->assertStatus(403);
        $this->getJson('/api/payments')->assertStatus(403);
        $this->postJson("/api/members/{$this->memberB->id}/app-access")->assertStatus(403);

        // Staff shared phone login: second staff sharing phone with owner works with own password
        User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'name' => 'Second Staff Shared Phone',
            'email' => 'secondstaff@akhada.test',
            'phone' => '9911001100', // same phone as owner
            'password' => 'secondStaff999',
            'role' => User::ROLE_BRANCH_MANAGER,
            'is_active' => true,
        ]);

        $this->app['auth']->forgetGuards();
        CurrentGym::clear();
        $this->postJson('/api/login', [
            'login' => '9911001100',
            'password' => 'secondStaff999',
        ])->assertOk()
            ->assertJsonPath('user.email', 'secondstaff@akhada.test');
    }

    public function test_bootstrap_query_budget_and_member_habit_endpoints(): void
    {
        CurrentGym::run($this->gym, function () {
            app(MembershipSaleService::class)->sell([
                'member' => $this->memberA,
                'plan' => $this->plan,
                'actor' => $this->frontDesk,
                'branch_id' => $this->branch->id,
                'paid_amount' => 1000,
                'payment_method' => 'cash',
                'client_uuid' => (string) Str::uuid(),
            ]);

            MemberWorkoutPlan::create([
                'gym_id' => $this->gym->id,
                'member_id' => $this->memberA->id,
                'trainer_id' => $this->trainer->id,
                'title' => 'Push Pull Strength',
                'goal' => 'strength',
                'difficulty' => 'beginner',
                'days_per_week' => 4,
                'status' => 'active',
                'schedule' => [
                    [
                        'day_name' => now()->format('l'),
                        'exercises' => [
                            ['exercise_name' => 'Push Ups', 'sets' => 3, 'reps' => '12'],
                        ],
                    ],
                ],
            ]);

            MemberDietPlan::create([
                'gym_id' => $this->gym->id,
                'member_id' => $this->memberA->id,
                'trainer_id' => $this->trainer->id,
                'title' => 'Lean Protein',
                'goal' => 'maintenance',
                'status' => 'active',
                'meals' => [
                    ['slot' => 'breakfast', 'slot_title' => 'Breakfast', 'items' => [['name' => 'Oats', 'calories' => 350]]],
                ],
            ]);

            AttendanceLog::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->memberA->id,
                'person_type' => 'member',
                'check_in_at' => now(),
                'method' => 'manual',
                'marked_by_user_id' => $this->frontDesk->id,
            ]);
        });

        $memberUser = User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'member_id' => $this->memberA->id,
            'name' => 'Rahul',
            'email' => 'habit@member.local',
            'phone' => '9876543210',
            'password' => Str::random(24),
            'pin_hash' => bcrypt('2580'),
            'role' => User::ROLE_MEMBER,
            'is_active' => true,
        ]);

        Sanctum::actingAs($memberUser);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $boot = $this->getJson('/api/member-portal/bootstrap');
        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();

        $boot->assertOk()
            ->assertJsonStructure([
                'profile' => ['name', 'photo_url', 'member_code', 'plan', 'end_date', 'days_left', 'valid_today', 'due', 'app_consent_at', 'upi_id'],
                'today' => ['today_date', 'today_workout', 'today_diet', 'water'],
                'streak',
                'week_visits',
                'week_target',
            ])
            ->assertJsonPath('profile.due', 500)
            ->assertJsonPath('profile.upi_id', 'akhada@okaxis')
            ->assertJsonPath('week_visits', 1);

        $this->assertLessThanOrEqual(12, $queries, "Expected <= 12 queries in bootstrap, got {$queries}");

        // Consent timestamp
        $this->postJson('/api/member-portal/consent')->assertOk()->assertJsonStructure(['app_consent_at']);
        $this->assertNotNull($this->memberA->fresh()->app_consent_at);

        // Invite friend -> referral lead in member's gym only (reuses duplicates)
        $this->postJson('/api/member-portal/invite-friend', [
            'name' => 'Amitabh Sharma',
            'phone' => '+91 98111 22333',
        ])->assertStatus(201)
            ->assertJsonPath('lead.source', 'referral')
            ->assertJsonPath('lead.gym_id', $this->gym->id);

        $this->postJson('/api/member-portal/invite-friend', [
            'name' => 'Amitabh Duplicate',
            'phone' => '9811122333',
        ])->assertOk()->assertJsonPath('reused', true);

        $this->assertSame(1, Lead::withoutGlobalScope('gym')->where('gym_id', $this->gym->id)->where('source', 'referral')->count());
        $this->assertSame(0, Lead::withoutGlobalScope('gym')->where('gym_id', $this->otherGym->id)->count());

        // Data request -> creates gym_member SupportTicket
        $this->postJson('/api/member-portal/data-request', ['type' => 'download'])
            ->assertStatus(201)
            ->assertJsonStructure(['message', 'ticket_number']);
        $this->assertDatabaseHas('support_tickets', [
            'gym_id' => $this->gym->id,
            'member_id' => $this->memberA->id,
            'subject' => 'Data download request',
        ]);
    }
}
