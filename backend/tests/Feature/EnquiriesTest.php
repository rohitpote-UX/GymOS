<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Lead;
use App\Models\Member;
use App\Models\SaasPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

/** Phase 15: enquiries list, duplicate hint, public enquiry form. */
class EnquiriesTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branch;
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setTime(12, 0));
        RateLimiter::clear('enquiry_submit');

        SaasPlan::create(['name' => 'Pro', 'code' => 'pro', 'price' => 999, 'billing_cycle' => 'monthly', 'max_branches' => 5, 'max_members' => 1000, 'features' => ['all'], 'is_active' => true]);
        $this->gym = Gym::create(['name' => 'Iron Pune', 'slug' => 'iron-pune', 'currency' => 'INR', 'status' => 'active']);
        $this->branch = Branch::create(['gym_id' => $this->gym->id, 'name' => 'Main', 'code' => 'MN', 'city' => 'Pune', 'is_primary' => true, 'is_active' => true]);
        $this->owner = User::create([
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'name' => 'Owner',
            'email' => 'owner@iron.test', 'password' => 'password123', 'role' => User::ROLE_GYM_OWNER, 'language' => 'en', 'is_active' => true,
        ]);
    }

    private function h(): array
    {
        return ['X-Gym-ID' => (string) $this->gym->id, 'X-Branch-ID' => (string) $this->branch->id, 'Accept' => 'application/json'];
    }

    public function test_adding_an_enquiry_warns_about_a_member_or_open_enquiry_with_the_same_phone(): void
    {
        Member::create([
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'member_code' => 'M1',
            'first_name' => 'Ramesh', 'last_name' => 'Patil', 'phone' => '+91 98765-43210', 'status' => 'active',
        ]);

        $this->actingAs($this->owner)->postJson('/api/leads', ['name' => 'Ramesh', 'phone' => '9876543210', 'source' => 'walk_in'], $this->h())
            ->assertStatus(409)
            ->assertJsonPath('duplicate.kind', 'member')
            ->assertJsonPath('duplicate.code', 'M1');

        $this->postJson('/api/leads', ['name' => 'Ramesh', 'phone' => '9876543210', 'source' => 'walk_in', 'allow_duplicate' => true], $this->h())
            ->assertStatus(201);

        $this->postJson('/api/leads', ['name' => 'Sita', 'phone' => '9123456789', 'source' => 'walk_in'], $this->h())->assertStatus(201);
        $this->postJson('/api/leads', ['name' => 'Sita again', 'phone' => '09123456789', 'source' => 'instagram'], $this->h())
            ->assertStatus(409)
            ->assertJsonPath('duplicate.kind', 'lead')
            ->assertJsonPath('duplicate.name', 'Sita');

        // A lost enquiry does not block a fresh one.
        Lead::where('phone', '9123456789')->update(['status' => 'lost']);
        $this->postJson('/api/leads', ['name' => 'Sita', 'phone' => '9123456789', 'source' => 'walk_in'], $this->h())->assertStatus(201);
    }

    public function test_call_today_filter_and_follow_up_sort(): void
    {
        $make = fn (string $name, string $phone, ?string $date, string $status = 'new') => Lead::create([
            'gym_id' => $this->gym->id, 'branch_id' => $this->branch->id, 'name' => $name, 'phone' => $phone,
            'source' => 'walk_in', 'status' => $status, 'followup_date' => $date,
        ]);
        $make('Late', '9000000001', now()->subDays(2)->toDateString());
        $make('Today', '9000000002', now()->toDateString(), 'contacted');
        $make('Later', '9000000003', now()->addDays(3)->toDateString());
        $make('Lost', '9000000004', now()->subDay()->toDateString(), 'lost');

        $res = $this->actingAs($this->owner)->getJson('/api/leads?due=1&sort=followup', $this->h())->assertOk();
        $this->assertSame(['Late', 'Today'], collect($res->json('leads.data'))->pluck('name')->all());
        $this->assertSame(2, $res->json('pipeline.due_today'));
    }

    public function test_public_enquiry_form_creates_one_enquiry_per_phone_and_hides_who_is_known(): void
    {
        $this->getJson('/api/enquiry/iron-pune/mn')->assertOk()->assertJsonPath('gym.name', 'Iron Pune')->assertJsonPath('branch.name', 'Main');
        $this->getJson('/api/enquiry/iron-pune/XX')->assertNotFound();
        $this->getJson('/api/enquiry/nope/MN')->assertNotFound();

        $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'Asha', 'phone' => '98220 11223', 'fitness_goal' => 'weight_loss', 'preferred_time' => 'evening'])
            ->assertStatus(201)->assertJsonPath('ok', true);
        $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'Asha K', 'phone' => '+919822011223', 'message' => 'Ladies batch?'])
            ->assertStatus(201);

        $leads = Lead::withoutGlobalScopes()->where('gym_id', $this->gym->id)->get();
        $this->assertCount(1, $leads);
        $this->assertSame('9822011223', $leads[0]->phone);
        $this->assertSame('website', $leads[0]->source);
        $this->assertSame($this->branch->id, $leads[0]->branch_id);
        $this->assertStringContainsString('Ladies batch?', $leads[0]->notes);
        $this->assertStringContainsString('evening', $leads[0]->notes);

        // Bots filling the hidden field and bad phones are refused.
        $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'Bot', 'phone' => '9811111111', 'website' => 'http://spam'])->assertStatus(422);
        $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'Short', 'phone' => '12345'])->assertStatus(422);
    }

    public function test_public_enquiry_form_is_rate_limited_and_respects_suspended_gyms(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'Person ' . $i, 'phone' => '98000000' . str_pad((string) $i, 2, '0', STR_PAD_LEFT)])->assertStatus(201);
        }
        $this->postJson('/api/enquiry/iron-pune/MN', ['name' => 'One more', 'phone' => '9800000099'])->assertStatus(429);

        $this->gym->update(['status' => 'suspended']);
        $this->getJson('/api/enquiry/iron-pune/MN')->assertNotFound();
    }
}
