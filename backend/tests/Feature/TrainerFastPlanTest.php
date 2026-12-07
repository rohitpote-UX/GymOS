<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\DietTemplate;
use App\Models\Exercise;
use App\Models\Food;
use App\Models\Gym;
use App\Models\Member;
use App\Models\MemberDietPlan;
use App\Models\MemberMembership;
use App\Models\MemberWorkoutPlan;
use App\Models\MembershipPlan;
use App\Models\PtSession;
use App\Models\SaasPlan;
use App\Models\User;
use App\Models\WorkoutTemplate;
use App\Services\FitnessLibrarySync;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Phase 14: trainer fast plans, Indian library, food swap, favourites, PT today. */
class TrainerFastPlanTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branch;
    private User $owner;
    private User $trainer;
    private User $otherTrainer;
    private User $frontDesk;
    private Member $mine;
    private Member $mine2;
    private Member $notMine;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setTime(12, 0));

        SaasPlan::create(['name' => 'Pro', 'code' => 'pro', 'price' => 999, 'billing_cycle' => 'monthly', 'max_branches' => 5, 'max_members' => 1000, 'features' => ['all'], 'is_active' => true]);
        $this->gym = Gym::create(['name' => 'Iron Pune', 'slug' => 'iron-pune', 'currency' => 'INR', 'status' => 'active']);
        $this->branch = Branch::create(['gym_id' => $this->gym->id, 'name' => 'Main', 'code' => 'MN', 'city' => 'Pune', 'is_primary' => true, 'is_active' => true]);

        $user = fn (string $name, string $role, array $extra = []) => User::create($extra + [
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'name' => $name,
            'email' => strtolower(str_replace(' ', '.', $name)) . '@iron.test', 'password' => 'password123',
            'role' => $role, 'language' => 'en', 'is_active' => true,
        ]);
        $this->owner = $user('Owner One', User::ROLE_GYM_OWNER);
        $this->trainer = $user('Trainer Ravi', User::ROLE_TRAINER, ['pt_session_rate' => 500]);
        $this->otherTrainer = $user('Trainer Sneha', User::ROLE_TRAINER, ['pt_session_rate' => 400]);
        $this->frontDesk = $user('Desk Pooja', User::ROLE_FRONT_DESK);

        $member = fn (string $code, ?int $trainerId) => Member::create([
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'assigned_trainer_id' => $trainerId,
            'member_code' => $code, 'first_name' => 'M' . $code, 'last_name' => 'Test', 'phone' => '98' . str_pad($code, 8, '0', STR_PAD_LEFT),
            'status' => 'active',
        ]);
        $this->mine = $member('101', $this->trainer->id);
        $this->mine2 = $member('102', $this->trainer->id);
        $this->notMine = $member('103', $this->otherTrainer->id);

        $this->seedLibrary();
    }

    private function seedLibrary(): void
    {
        $this->artisan('db:seed', ['--class' => \Database\Seeders\WorkoutAndNutritionSeeder::class])->assertSuccessful();
        (new FitnessLibrarySync())->run();
    }

    private function h(): array
    {
        return ['X-Gym-ID' => $this->gym->id, 'X-Branch-ID' => $this->branch->id];
    }

    // ---------------------------------------------------------------- library sync

    public function test_sync_is_idempotent_and_builds_safe_indian_templates(): void
    {
        $again = (new FitnessLibrarySync())->run();
        $this->assertSame(['exercises' => 0, 'foods' => 0, 'workout_templates' => 0, 'diet_templates' => 0], $again);

        $this->assertSame(24, DietTemplate::withoutGlobalScopes()->where('slug', 'like', 'sys-diet-%')->count());
        $this->assertSame(14, WorkoutTemplate::withoutGlobalScopes()->where('slug', 'like', 'sys-wk-%')->count());

        // Every Jain diet uses only Jain-tagged foods; every veg diet has no egg or meat.
        $foods = Food::withoutGlobalScopes()->get()->keyBy('id');
        foreach (DietTemplate::withoutGlobalScopes()->whereIn('dietary_preference', ['jain', 'vegetarian'])->whereNotNull('slug')->get() as $tpl) {
            foreach ($tpl->meals as $meal) {
                foreach ($meal['items'] as $item) {
                    $tags = (array) $foods[$item['food_id']]->dietary_tags;
                    if ($tpl->dietary_preference === 'jain') {
                        $this->assertContains('jain', $tags, "{$item['name']} in {$tpl->title}");
                    }
                    $this->assertNotContains('non_veg', $tags, "{$item['name']} in {$tpl->title}");
                }
            }
        }

        // Macros are computed from food rows, and every meal slot has a stable key.
        $tpl = DietTemplate::withoutGlobalScopes()->where('slug', 'sys-diet-vegetarian-fat_loss-regular')->first();
        $this->assertGreaterThan(1000, $tpl->target_calories);
        $this->assertSame(['breakfast', 'mid_morning', 'lunch', 'evening', 'dinner'], array_column($tpl->meals, 'slot'));

        // Weekly schedules are 7 days, Monday first, so "today" lookups work.
        $wk = WorkoutTemplate::withoutGlobalScopes()->where('slug', 'sys-wk-senior-3')->first();
        $this->assertCount(7, $wk->schedule);
        $this->assertStringStartsWith('Monday', $wk->schedule[0]['day_name']);
        $this->assertSame('beginner', $wk->difficulty);
    }

    public function test_sync_never_touches_gym_owned_rows(): void
    {
        $custom = DietTemplate::withoutGlobalScopes()->where('slug', 'sys-diet-jain-balanced-budget')->first();
        $custom->update(['is_system' => false, 'gym_id' => $this->gym->id, 'title' => 'Our own Jain plan']);

        (new FitnessLibrarySync())->run();

        $this->assertSame('Our own Jain plan', $custom->fresh()->title);
    }

    // ---------------------------------------------------------------- suggest

    public function test_suggest_respects_food_preference_and_level(): void
    {
        $get = fn (array $q) => $this->actingAs($this->trainer)->withHeaders($this->h())->getJson('/api/fitness/suggest?' . http_build_query($q));

        foreach (['jain' => ['jain'], 'vegetarian' => ['vegetarian', 'jain'], 'eggetarian' => ['eggetarian', 'vegetarian', 'jain']] as $pref => $allowed) {
            foreach (['lose_fat', 'gain_weight', 'senior'] as $goal) {
                $res = $get(['goal' => $goal, 'preference' => $pref, 'budget' => 1])->assertOk();
                $this->assertContains($res->json('diet.template.dietary_preference'), $allowed);
                foreach ($res->json('diet_options') as $opt) {
                    $this->assertContains($opt['dietary_preference'], $allowed);
                }
            }
        }

        $res = $get(['goal' => 'lose_fat', 'preference' => 'jain', 'budget' => 1])->assertOk();
        $this->assertTrue($res->json('diet.exact'));
        $this->assertSame('fat_loss', $res->json('diet.template.goal'));
        $this->assertTrue((bool) $res->json('diet.template.is_budget'));

        // Beginner never gets an intermediate/advanced plan.
        foreach (['lose_fat', 'gain_weight', 'strength'] as $goal) {
            $res = $get(['goal' => $goal, 'level' => 'beginner', 'days' => 4])->assertOk();
            foreach ($res->json('workout_options') as $opt) {
                $this->assertSame('beginner', $opt['difficulty'], $goal);
            }
        }

        $res = $get(['goal' => 'senior', 'level' => 'beginner', 'days' => 3])->assertOk();
        $this->assertSame('senior_fitness', $res->json('workout.template.goal'));
        $this->assertTrue($res->json('workout.exact'));

        $get(['goal' => 'nonsense'])->assertStatus(422);
        $this->actingAs($this->frontDesk)->withHeaders($this->h())->getJson('/api/fitness/suggest?goal=lose_fat')->assertStatus(403);
    }

    // ---------------------------------------------------------------- bulk assign

    public function test_bulk_assign_creates_skips_replaces_and_guards_members(): void
    {
        $tpl = WorkoutTemplate::withoutGlobalScopes()->where('slug', 'sys-wk-fat-loss-3')->first();
        $post = fn (array $body, ?User $as = null) => $this->actingAs($as ?? $this->trainer)->withHeaders($this->h())->postJson('/api/workout-plans/bulk-assign', $body);

        $post(['template_id' => $tpl->id, 'member_ids' => [$this->mine->id, $this->mine2->id]])
            ->assertStatus(201)->assertJson(['created' => 2, 'skipped' => 0]);
        $post(['template_id' => $tpl->id, 'member_ids' => [$this->mine->id, $this->mine2->id], 'replace' => false])
            ->assertStatus(201)->assertJson(['created' => 0, 'skipped' => 2]);
        $post(['template_id' => $tpl->id, 'member_ids' => [$this->mine->id], 'replace' => true])
            ->assertStatus(201)->assertJson(['created' => 1]);
        $this->assertSame(1, MemberWorkoutPlan::where('member_id', $this->mine->id)->where('status', 'active')->count());
        $this->assertSame(1, MemberWorkoutPlan::where('member_id', $this->mine->id)->where('status', 'archived')->count());

        // Not my member → 403, nothing created.
        $post(['template_id' => $tpl->id, 'member_ids' => [$this->mine->id, $this->notMine->id]])->assertStatus(403);
        $this->assertSame(0, MemberWorkoutPlan::where('member_id', $this->notMine->id)->count());

        // Owner can assign anyone; limits are enforced.
        $post(['template_id' => $tpl->id, 'member_ids' => [$this->notMine->id]], $this->owner)->assertStatus(201);
        $post(['template_id' => $tpl->id, 'member_ids' => range(1, 51)], $this->owner)->assertStatus(422);

        $otherGym = Gym::create(['name' => 'Other', 'slug' => 'other', 'currency' => 'INR', 'status' => 'active']);
        $otherBranch = Branch::create(['gym_id' => $otherGym->id, 'name' => 'B', 'code' => 'OB', 'city' => 'Pune', 'is_primary' => true, 'is_active' => true]);
        $foreign = Member::withoutGlobalScopes()->create(['gym_id' => $otherGym->id, 'primary_branch_id' => $otherBranch->id, 'member_code' => 'X1', 'first_name' => 'X', 'phone' => '9000000001', 'status' => 'active']);
        $post(['template_id' => $tpl->id, 'member_ids' => [$foreign->id]], $this->owner)->assertStatus(422);
    }

    public function test_diet_bulk_assign_copies_meals_in_one_format(): void
    {
        $tpl = DietTemplate::withoutGlobalScopes()->where('slug', 'sys-diet-jain-balanced-regular')->first();
        $this->actingAs($this->trainer)->withHeaders($this->h())
            ->postJson('/api/diet-plans/bulk-assign', ['template_id' => $tpl->id, 'member_ids' => [$this->mine->id]])
            ->assertStatus(201);

        $plan = MemberDietPlan::where('member_id', $this->mine->id)->firstOrFail();
        $first = $plan->meals[0];
        foreach (['slot', 'slot_title', 'slot_name', 'time', 'time_hint'] as $key) {
            $this->assertArrayHasKey($key, $first);
        }
        $item = $first['items'][0];
        $this->assertSame($item['name'], $item['food_name']);
        $this->assertIsString($item['quantity']);
    }

    public function test_builder_style_meals_get_unique_slot_keys(): void
    {
        $plan = MemberDietPlan::create([
            'gym_id' => $this->gym->id, 'member_id' => $this->mine->id, 'trainer_id' => $this->trainer->id,
            'title' => 'Hand made', 'goal' => 'balanced', 'dietary_preference' => 'vegetarian',
            'target_calories' => 1800, 'status' => 'active', 'start_date' => now()->toDateString(),
            'meals' => [
                ['slot_name' => 'Breakfast', 'time_hint' => '08:00 AM', 'items' => [['food_name' => 'Poha', 'quantity' => '1 plate', 'calories' => 250]]],
                ['slot_name' => 'Snack', 'time_hint' => '11:00 AM', 'items' => []],
                ['slot_name' => 'Snack', 'time_hint' => '05:00 PM', 'items' => []],
            ],
        ]);

        $slots = array_column($plan->fresh()->meals, 'slot');
        $this->assertSame('breakfast', $slots[0]);
        $this->assertCount(3, array_unique($slots), 'each meal must log separately');
    }

    // ---------------------------------------------------------------- food swap

    public function test_swap_keeps_calories_close_and_respects_preference_and_ownership(): void
    {
        $tpl = DietTemplate::withoutGlobalScopes()->where('slug', 'sys-diet-jain-balanced-regular')->first();
        $this->actingAs($this->trainer)->withHeaders($this->h())
            ->postJson('/api/diet-plans/bulk-assign', ['template_id' => $tpl->id, 'member_ids' => [$this->mine->id]])->assertStatus(201);
        $plan = MemberDietPlan::where('member_id', $this->mine->id)->firstOrFail();

        $lunchIdx = array_search('lunch', array_column($plan->meals, 'slot'), true);
        $old = $plan->meals[$lunchIdx]['items'][0]; // 2 roti
        $bhakri = Food::withoutGlobalScopes()->where('name', 'Jowar Bhakri')->first();

        $similar = $this->actingAs($this->trainer)->withHeaders($this->h())
            ->getJson("/api/foods/{$old['food_id']}/similar?preference=jain")->assertOk()->json('foods');
        $this->assertContains('Jowar Bhakri', array_column($similar, 'name'));
        foreach ($similar as $f) {
            $this->assertContains('jain', $f['dietary_tags']);
        }

        $res = $this->actingAs($this->trainer)->withHeaders($this->h())
            ->postJson("/api/diet-plans/{$plan->id}/swap-item", ['meal_index' => $lunchIdx, 'item_index' => 0, 'food_id' => $bhakri->id])
            ->assertOk();
        $new = $res->json('item');
        $this->assertSame('Jowar Bhakri', $new['name']);
        $this->assertSame('ज्वारीची भाकरी', $new['name_mr']);
        $this->assertEqualsWithDelta($old['calories'], $new['calories'], $old['calories'] * 0.35);
        $this->assertSame('Jowar Bhakri', MemberDietPlan::find($plan->id)->meals[$lunchIdx]['items'][0]['food_name']);

        // Egg in a Jain plan → refused.
        $egg = Food::withoutGlobalScopes()->where('name', 'Whole Boiled Egg')->first();
        $this->actingAs($this->trainer)->withHeaders($this->h())
            ->postJson("/api/diet-plans/{$plan->id}/swap-item", ['meal_index' => $lunchIdx, 'item_index' => 0, 'food_id' => $egg->id])
            ->assertStatus(422);

        // Another trainer cannot touch it; front desk cannot either.
        $this->actingAs($this->otherTrainer)->withHeaders($this->h())
            ->postJson("/api/diet-plans/{$plan->id}/swap-item", ['meal_index' => $lunchIdx, 'item_index' => 0, 'food_id' => $bhakri->id])
            ->assertStatus(403);
        $this->actingAs($this->frontDesk)->withHeaders($this->h())
            ->postJson("/api/diet-plans/{$plan->id}/swap-item", ['meal_index' => $lunchIdx, 'item_index' => 0, 'food_id' => $bhakri->id])
            ->assertStatus(403);
    }

    // ---------------------------------------------------------------- favourites + library scoping

    public function test_favourites_and_library_stay_inside_the_gym(): void
    {
        $squat = Exercise::withoutGlobalScopes()->where('name', 'Bodyweight Squat')->first();
        $h = $this->h();

        $this->actingAs($this->trainer)->withHeaders($h)->postJson('/api/exercise-favourites', ['exercise_id' => $squat->id])->assertStatus(201);
        $this->actingAs($this->trainer)->withHeaders($h)->postJson('/api/exercise-favourites', ['exercise_id' => $squat->id])->assertStatus(201);
        $this->actingAs($this->trainer)->withHeaders($h)->getJson('/api/exercise-favourites')->assertJson(['exercise_ids' => [$squat->id]]);
        $this->actingAs($this->otherTrainer)->withHeaders($h)->getJson('/api/exercise-favourites')->assertJson(['exercise_ids' => []]);
        $this->actingAs($this->trainer)->withHeaders($h)->deleteJson("/api/exercise-favourites/{$squat->id}")->assertOk();
        $this->actingAs($this->trainer)->withHeaders($h)->getJson('/api/exercise-favourites')->assertJson(['exercise_ids' => []]);

        $otherGym = Gym::create(['name' => 'Other', 'slug' => 'other-2', 'currency' => 'INR', 'status' => 'active']);
        $secret = Exercise::withoutGlobalScopes()->create(['gym_id' => $otherGym->id, 'is_system' => false, 'name' => 'Other Gym Secret Move', 'category' => 'legs', 'is_active' => true]);

        $this->actingAs($this->trainer)->withHeaders($h)->postJson('/api/exercise-favourites', ['exercise_id' => $secret->id])->assertStatus(404);
        $names = array_column($this->actingAs($this->trainer)->withHeaders($h)->getJson('/api/exercise-library')->assertOk()->json(), 'name');
        $this->assertContains('Bodyweight Squat', $names);
        $this->assertNotContains('Other Gym Secret Move', $names);
    }

    // ---------------------------------------------------------------- PT today

    public function test_pt_today_counts_sessions_left_and_month_earnings(): void
    {
        $plan = MembershipPlan::create(['gym_id' => $this->gym->id, 'name' => 'PT 12', 'duration_days' => 30, 'price' => 6000, 'is_active' => true]);
        $mm = MemberMembership::create([
            'gym_id' => $this->gym->id, 'member_id' => $this->mine->id, 'membership_plan_id' => $plan->id, 'branch_id' => $this->branch->id,
            'start_date' => now()->subDays(3)->toDateString(), 'end_date' => now()->addDays(27)->toDateString(),
            'price_paid' => 6000, 'status' => 'active', 'total_pt_sessions' => 12, 'completed_pt_sessions' => 4,
        ]);
        $session = fn (User $tr, Member $m, string $date, string $time, string $status = 'scheduled') => PtSession::create([
            'gym_id' => $this->gym->id, 'branch_id' => $this->branch->id, 'member_id' => $m->id, 'trainer_id' => $tr->id,
            'member_membership_id' => $m->is($this->mine) ? $mm->id : null,
            'session_date' => $date, 'start_time' => $time, 'status' => $status,
        ]);
        $today = $session($this->trainer, $this->mine, now()->toDateString(), '07:30:00');
        $session($this->trainer, $this->mine2, now()->subDay()->toDateString(), '07:30:00'); // yesterday: not today
        $session($this->otherTrainer, $this->notMine, now()->toDateString(), '18:00:00');

        $this->assertSame(now()->toDateString() . 'T07:30:00', $today->fresh()->scheduled_at);

        // My members list loads with the active membership and its plan (ofMany join must not be ambiguous).
        $list = $this->actingAs($this->trainer)->withHeaders($this->h())->getJson('/api/trainer-portal/members')->assertOk()->json('members');
        $this->assertCount(2, $list);
        $withPlan = collect($list)->firstWhere('id', $this->mine->id);
        $this->assertSame('PT 12', $withPlan['active_membership']['plan']['name']);

        $dash = $this->actingAs($this->trainer)->withHeaders($this->h())->getJson('/api/trainer-portal/dashboard')->assertOk();
        $this->assertCount(1, $dash->json('today_sessions'));
        $this->assertSame(8, $dash->json('today_sessions.0.sessions_left'));
        $this->assertSame([], $dash->json('trainers'));

        // Done once → package count goes up once, even if tapped twice.
        $this->actingAs($this->trainer)->withHeaders($this->h())->postJson("/api/trainer-portal/sessions/{$today->id}/complete", ['status' => 'completed', 'notes' => 'Good form'])->assertOk();
        $this->actingAs($this->trainer)->withHeaders($this->h())->postJson("/api/trainer-portal/sessions/{$today->id}/complete", ['status' => 'completed'])->assertOk();
        $this->assertSame(5, $mm->fresh()->completed_pt_sessions);
        $this->assertSame('Good form', $today->fresh()->trainer_notes);

        $dash = $this->actingAs($this->trainer)->withHeaders($this->h())->getJson('/api/trainer-portal/dashboard')->assertOk();
        $this->assertSame(1, $dash->json('metrics.completed_sessions_month'));
        $this->assertEquals(500, $dash->json('metrics.session_earnings_month'));
        $this->assertSame(7, $dash->json('today_sessions.0.sessions_left'));

        // Another trainer cannot complete my session.
        $this->actingAs($this->otherTrainer)->withHeaders($this->h())->postJson("/api/trainer-portal/sessions/{$today->id}/complete")->assertStatus(403);

        // Owner whole-team view sees both trainers' sessions today and the trainer list.
        $team = $this->actingAs($this->owner)->withHeaders($this->h())->getJson('/api/trainer-portal/dashboard?all=1')->assertOk();
        $this->assertCount(2, $team->json('today_sessions'));
        $this->assertNull($team->json('trainer'));
        $this->assertCount(2, $team->json('trainers'));
        $one = $this->actingAs($this->owner)->withHeaders($this->h())->getJson("/api/trainer-portal/dashboard?trainer_id={$this->otherTrainer->id}")->assertOk();
        $this->assertCount(1, $one->json('today_sessions'));
    }
}
