<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\GymQrCode;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicCheckInPrivacyTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gym;
    protected Branch $branch;
    protected MembershipPlan $plan;
    protected GymQrCode $qr;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gym = Gym::create([
            'name' => 'IronCore Privacy Test Gym',
            'slug' => 'ironcore-test',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Main Branch',
                'code' => 'MAIN',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'Gold 30',
                'price' => 1500,
                'duration_days' => 30,
                'is_active' => true,
            ]);

            $member = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'ICF-0001',
                'first_name' => 'Aarav',
                'last_name' => 'SecretLastName',
                'phone' => '9876543210',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $member->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => now()->subDays(2)->toDateString(),
                'end_date' => now()->addDays(20)->toDateString(),
                'status' => 'active',
                'price_paid' => 1500,
            ]);

            $this->qr = GymQrCode::createUnique($this->gym->id, $this->branch->id);
        });
    }

    public function test_invalid_short_or_wildcard_queries_return_422_without_leaking_names(): void
    {
        foreach (['abc', '7', '98765', '%'] as $badInput) {
            $res = $this->postJson('/api/self-check-in/verify-member', [
                'token' => $this->qr->token,
                'phone' => $badInput,
            ]);

            $res->assertStatus(422);
            $this->assertStringNotContainsString('Aarav', $res->getContent());
            $this->assertStringNotContainsString('SecretLastName', $res->getContent());
        }
    }

    public function test_resolve_rejects_numeric_ids_and_unknown_branch_codes(): void
    {
        // Numeric gym ID rejected
        $this->getJson("/api/self-check-in/resolve/{$this->gym->id}/MAIN")->assertStatus(404);

        // Numeric branch ID rejected
        $this->getJson("/api/self-check-in/resolve/{$this->gym->slug}/{$this->branch->id}")->assertStatus(404);

        // Unknown branch code must 404 (no fallback to primary branch)
        $this->getJson("/api/self-check-in/resolve/{$this->gym->slug}/UNKNOWN99")->assertStatus(404);

        // Normalized gym name slugified from name instead of exact slug must 404
        $this->getJson('/api/self-check-in/resolve/ironcore-privacy-test-gym/MAIN')->assertStatus(404);

        // Exact slug + case-insensitive branch code succeeds
        $this->getJson('/api/self-check-in/resolve/ironcore-test/main')
            ->assertStatus(200)
            ->assertJsonPath('branch.code', 'MAIN');
    }

    public function test_found_member_response_exposes_first_name_only_and_masks_phone(): void
    {
        $res = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $this->qr->token,
            'phone' => '+91 98765 43210',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('member.first_name', 'Aarav')
            ->assertJsonPath('member.phone', '98•••••210');

        $memberPayload = $res->json('member');
        $this->assertArrayNotHasKey('raw_phone', $memberPayload);
        $this->assertArrayNotHasKey('id', $memberPayload);
        $this->assertStringNotContainsString('SecretLastName', $res->getContent());
        $this->assertStringNotContainsString('9876543210', $res->getContent());

        // Confirm endpoint must also omit last name
        $confirmRes = $this->postJson('/api/self-check-in/confirm', [
            'token' => $this->qr->token,
            'confirmation_token' => $res->json('confirmation_token'),
        ])->assertStatus(201);
        $this->assertStringNotContainsString('SecretLastName', $confirmRes->getContent());

        // Non-existent phone and inactive member return the exact same shape & message
        CurrentGym::run($this->gym, function () {
            Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'ICF-INACT',
                'first_name' => 'HiddenInactive',
                'last_name' => 'Person',
                'phone' => '9899900001',
                'status' => 'inactive',
            ]);
        });

        $notFoundRes = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $this->qr->token,
            'phone' => '9899900009',
        ])->assertStatus(422);

        $inactiveRes = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $this->qr->token,
            'phone' => '9899900001',
        ])->assertStatus(422);

        $this->assertSame($notFoundRes->json(), $inactiveRes->json());
        $this->assertStringNotContainsString('HiddenInactive', $inactiveRes->getContent());
    }

    public function test_two_members_sharing_phone_require_member_id(): void
    {
        CurrentGym::run($this->gym, function () {
            $second = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'ICF-0002',
                'first_name' => 'Priya',
                'last_name' => 'Family',
                'phone' => '9876543210',
                'status' => 'active',
            ]);

            MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $second->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => now()->toDateString(),
                'end_date' => now()->addDays(20)->toDateString(),
                'status' => 'active',
                'price_paid' => 1500,
            ]);
        });

        $ambiguous = $this->postJson('/api/self-check-in/verify-member', [
            'token' => $this->qr->token,
            'phone' => '09876543210',
        ])->assertStatus(422);

        $this->assertStringContainsString('Member ID', $ambiguous->json('message'));
        $this->assertStringNotContainsString('Aarav', $ambiguous->getContent());
        $this->assertStringNotContainsString('Priya', $ambiguous->getContent());

        // Exact case-insensitive Member ID resolves uniquely
        $this->postJson('/api/self-check-in/verify-member', [
            'token' => $this->qr->token,
            'phone' => 'icf-0002',
        ])->assertStatus(200)
            ->assertJsonPath('member.first_name', 'Priya');
    }

    public function test_eleventh_verify_request_in_one_minute_is_rate_limited(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $res = $this->withServerVariables(['REMOTE_ADDR' => '10.20.30.40'])
                ->postJson('/api/self-check-in/verify-member', [
                    'token' => $this->qr->token,
                    'phone' => '9876543210',
                ]);
            $this->assertNotSame(429, $res->status());
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.20.30.40'])
            ->postJson('/api/self-check-in/verify-member', [
                'token' => $this->qr->token,
                'phone' => '9876543210',
            ])->assertStatus(429);
    }
}
