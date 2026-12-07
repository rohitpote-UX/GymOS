<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\SaasPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Phase 16: import members from a register (paste / CSV). */
class MemberImportTest extends TestCase
{
    use RefreshDatabase;

    private Gym $gym;
    private Branch $branch;
    private User $owner;
    private MembershipPlan $monthly;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->setDate(2026, 12, 8)->setTime(12, 0));

        SaasPlan::create(['name' => 'Pro', 'code' => 'pro', 'price' => 999, 'billing_cycle' => 'monthly', 'max_branches' => 5, 'max_members' => 1000, 'features' => ['all'], 'is_active' => true]);
        $this->gym = Gym::create(['name' => 'Iron Pune', 'slug' => 'iron-pune', 'currency' => 'INR', 'status' => 'active']);
        $this->branch = Branch::create(['gym_id' => $this->gym->id, 'name' => 'Main', 'code' => 'MN', 'city' => 'Pune', 'is_primary' => true, 'is_active' => true]);
        $this->owner = User::create([
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'name' => 'Owner',
            'email' => 'owner@iron.test', 'password' => 'password123', 'role' => User::ROLE_GYM_OWNER, 'language' => 'en', 'is_active' => true,
        ]);
        $this->monthly = MembershipPlan::create(['gym_id' => $this->gym->id, 'name' => '1 month', 'duration_days' => 30, 'price' => 1000, 'is_active' => true]);
        MembershipPlan::create(['gym_id' => $this->gym->id, 'name' => '3 months', 'duration_days' => 90, 'price' => 2700, 'is_active' => true]);
    }

    private function h(): array
    {
        return ['X-Gym-ID' => (string) $this->gym->id, 'X-Branch-ID' => (string) $this->branch->id, 'Accept' => 'application/json'];
    }

    private function rows(): array
    {
        return [
            ['name' => 'Ramesh Patil', 'phone' => '+91 98765-43210', 'plan' => '1 Month', 'start' => '01/12/2026', 'end' => '', 'paid' => '₹600', 'due' => '400'],
            ['name' => 'Sita Jadhav', 'phone' => '9123456789', 'plan' => '', 'start' => '15/09/2026', 'end' => '13/12/2026', 'paid' => '2,700/-', 'due' => ''],
            ['name' => '', 'phone' => '12345', 'plan' => 'Gold', 'start' => '31/02/2026', 'end' => '', 'paid' => 'abc', 'due' => ''],
            ['name' => 'Ramesh again', 'phone' => '09876543210', 'plan' => '1 month', 'start' => '', 'end' => '', 'paid' => '', 'due' => ''],
        ];
    }

    public function test_preview_explains_each_row_and_changes_nothing(): void
    {
        $res = $this->actingAs($this->owner)->postJson('/api/member-imports/preview', ['rows' => $this->rows()], $this->h())->assertOk();

        $this->assertSame(['ok' => 2, 'skip' => 1, 'error' => 1], $res->json('counts'));
        $this->assertSame('ok', $res->json('rows.0.status'));
        $this->assertSame('2026-12-30', $res->json('rows.0.end'));
        $this->assertEquals(400, $res->json('rows.0.due'));
        $this->assertSame('3 months', $res->json('rows.1.plan_name'));
        $this->assertContains('plan_guessed', $res->json('rows.1.warnings'));
        $this->assertEqualsCanonicalizing(['name_missing', 'phone_bad', 'date_bad', 'plan_unknown', 'amount_bad'], $res->json('rows.2.errors'));
        $this->assertSame(['repeat_in_file'], $res->json('rows.3.errors'));
        $this->assertSame(['Gold'], $res->json('unknown_plans'));
        $this->assertSame(0, Member::count());
    }

    public function test_import_creates_members_with_opening_balance_not_counted_today_and_is_idempotent(): void
    {
        $res = $this->actingAs($this->owner)->postJson('/api/member-imports', ['rows' => $this->rows(), 'plan_map' => ['Gold' => $this->monthly->id]], $this->h())
            ->assertCreated();
        $this->assertSame(2, $res->json('created'));

        $ramesh = Member::where('first_name', 'Ramesh')->firstOrFail();
        $this->assertSame('9876543210', $ramesh->phone);
        $this->assertEquals(400, (float) $ramesh->outstanding_balance);
        $this->assertSame('active', $ramesh->status);

        $sita = Member::where('first_name', 'Sita')->firstOrFail();
        $this->assertEquals(0, (float) $sita->outstanding_balance);
        $this->assertSame('2026-12-13', $sita->memberships()->first()->end_date->toDateString());

        // Opening money is not today's collection.
        $this->assertSame(0, Payment::whereDate('payment_date', now()->toDateString())->count());
        $this->assertSame(2, Payment::where('payment_method', 'opening_balance')->count());

        // Second run with the same rows adds nobody.
        $again = $this->postJson('/api/member-imports', ['rows' => $this->rows()], $this->h())->assertCreated();
        $this->assertSame(0, $again->json('created'));
        $this->assertSame(2, Member::count());
    }

    public function test_undo_removes_the_whole_batch_but_not_after_a_member_was_used(): void
    {
        $first = $this->actingAs($this->owner)->postJson('/api/member-imports', ['rows' => array_slice($this->rows(), 0, 2)], $this->h())->assertCreated();
        $this->postJson('/api/member-imports/' . $first->json('batch_id') . '/undo', [], $this->h())->assertOk()->assertJsonPath('removed', 2);
        $this->assertSame(0, Member::withTrashed()->count());
        $this->assertSame(0, Payment::count());

        $second = $this->postJson('/api/member-imports', ['rows' => array_slice($this->rows(), 0, 2)], $this->h())->assertCreated();
        $member = Member::where('first_name', 'Ramesh')->firstOrFail();
        Payment::create([
            'gym_id' => $this->gym->id, 'branch_id' => $this->branch->id, 'member_id' => $member->id, 'receipt_number' => 'R-X',
            'type' => 'payment', 'amount' => 100, 'payment_method' => 'cash', 'payment_date' => now()->toDateString(), 'status' => 'completed',
        ]);
        $this->postJson('/api/member-imports/' . $second->json('batch_id') . '/undo', [], $this->h())
            ->assertStatus(422)->assertJsonPath('code', 'undo_touched')->assertJsonPath('members.0.name', 'Ramesh Patil');

        $this->travel(25)->hours();
        $this->postJson('/api/member-imports/' . $second->json('batch_id') . '/undo', [], $this->h())->assertStatus(422)->assertJsonPath('code', 'undo_expired');
    }

    public function test_finishing_setup_is_remembered(): void
    {
        $this->actingAs($this->owner)->putJson('/api/settings', ['settings' => ['setup_done' => true]], $this->h())->assertOk();
        $this->getJson('/api/settings', $this->h())->assertOk()->assertJsonPath('settings.setup_done', true);
    }

    public function test_sample_members_never_get_messages_and_can_be_removed_any_time(): void
    {
        $res = $this->actingAs($this->owner)->postJson('/api/member-imports/sample', [], $this->h())->assertCreated();
        $this->assertSame(6, $res->json('created'));
        $this->assertSame(6, Member::where('do_not_message', true)->count());
        $this->assertGreaterThan(0, (float) Member::where('first_name', 'Kavita')->where('last_name', 'Sample')->value('outstanding_balance'));
        $this->assertSame($res->json('batch_id'), $this->gym->fresh()->settings['sample_batch_id']);

        // A second tap does not add more.
        $this->postJson('/api/member-imports/sample', [], $this->h())->assertOk()->assertJsonPath('already', true);

        // Used and old: still removable in one tap.
        $member = Member::where('first_name', 'Ramesh')->firstOrFail();
        Payment::create([
            'gym_id' => $this->gym->id, 'branch_id' => $this->branch->id, 'member_id' => $member->id, 'receipt_number' => 'R-S',
            'type' => 'payment', 'amount' => 100, 'payment_method' => 'cash', 'payment_date' => now()->toDateString(), 'status' => 'completed',
        ]);
        $this->travel(3)->days();
        $this->postJson('/api/member-imports/' . $res->json('batch_id') . '/undo', [], $this->h())->assertOk()->assertJsonPath('removed', 6);
        $this->assertSame(0, Member::withTrashed()->count());
        $this->assertArrayNotHasKey('sample_batch_id', $this->gym->fresh()->settings ?? []);
    }

    public function test_only_owner_or_manager_can_import_and_300_rows_finish_quickly(): void
    {
        $desk = User::create([
            'gym_id' => $this->gym->id, 'primary_branch_id' => $this->branch->id, 'name' => 'Desk',
            'email' => 'desk@iron.test', 'password' => 'password123', 'role' => 'front_desk', 'language' => 'en', 'is_active' => true,
        ]);
        $this->actingAs($desk)->postJson('/api/member-imports/preview', ['rows' => $this->rows()], $this->h())->assertForbidden();

        $rows = [];
        for ($i = 0; $i < 300; $i++) {
            $rows[] = ['name' => "Member {$i}", 'phone' => (string) (9000000000 + $i), 'plan' => '1 month', 'start' => '01-11-2026', 'end' => '', 'paid' => '1000', 'due' => '0'];
        }
        $t = microtime(true);
        $res = $this->actingAs($this->owner)->postJson('/api/member-imports', ['rows' => $rows], $this->h())->assertCreated();
        $this->assertSame(300, $res->json('created'));
        $this->assertLessThan(120, microtime(true) - $t);
        $this->assertSame(300, Member::where('status', 'expired')->count()); // 1 Nov + 30 days has ended by 8 Dec
    }
}
