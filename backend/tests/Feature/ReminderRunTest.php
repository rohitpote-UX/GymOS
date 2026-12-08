<?php

namespace Tests\Feature;

use App\Models\ActionItem;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\User;
use App\Models\WhatsAppLog;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ReminderRunTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gymA;
    protected Branch $branchA;
    protected User $ownerA;
    protected Gym $gymB;
    protected Branch $branchB;
    protected User $ownerB;
    protected MembershipPlan $planA;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.whatsapp.token' => null,
            'services.whatsapp.phone_number_id' => null,
            'queue.default' => 'sync',
        ]);

        $this->gymA = Gym::create([
            'name' => 'Iron Core Gym',
            'slug' => 'iron-core-a',
            'phone' => '9820010001',
            'email' => 'a@ironcore.test',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['whatsapp', 'finance', 'members'],
            'settings' => ['language' => 'en', 'upi_id' => 'ironcore@okaxis'],
        ]);
        $this->branchA = Branch::create(['gym_id' => $this->gymA->id, 'name' => 'Main', 'code' => 'M1', 'is_primary' => true]);
        $this->ownerA = User::create([
            'gym_id' => $this->gymA->id,
            'primary_branch_id' => $this->branchA->id,
            'name' => 'Owner A',
            'email' => 'ownerA@ironcore.test',
            'phone' => '9820010001',
            'password' => Hash::make('password'),
            'role' => User::ROLE_GYM_OWNER,
            'is_active' => true,
        ]);
        $this->ownerA->branches()->attach($this->branchA->id, ['gym_id' => $this->gymA->id]);

        $this->planA = MembershipPlan::create([
            'gym_id' => $this->gymA->id,
            'name' => 'Monthly',
            'duration_days' => 30,
            'price' => 1500,
            'is_active' => true,
        ]);

        $this->gymB = Gym::create([
            'name' => 'Titan Gym B',
            'slug' => 'titan-b',
            'phone' => '9820020002',
            'email' => 'b@titan.test',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['whatsapp', 'finance', 'members'],
        ]);
        $this->branchB = Branch::create(['gym_id' => $this->gymB->id, 'name' => 'West', 'code' => 'W1', 'is_primary' => true]);
        $this->ownerB = User::create([
            'gym_id' => $this->gymB->id,
            'primary_branch_id' => $this->branchB->id,
            'name' => 'Owner B',
            'email' => 'ownerB@titan.test',
            'phone' => '9820020002',
            'password' => Hash::make('password'),
            'role' => User::ROLE_GYM_OWNER,
            'is_active' => true,
        ]);
        $this->ownerB->branches()->attach($this->branchB->id, ['gym_id' => $this->gymB->id]);
    }

    protected function makeMember(Gym $gym, Branch $branch, array $attrs = []): Member
    {
        $code = 'M-' . rand(1000, 9999);
        return Member::create(array_merge([
            'gym_id' => $gym->id,
            'primary_branch_id' => $branch->id,
            'member_code' => $code,
            'first_name' => 'Test',
            'last_name' => 'Member',
            'phone' => '98200' . rand(10000, 99999),
            'status' => 'active',
            'do_not_message' => false,
            'joined_date' => now()->subDays(20)->toDateString(),
        ], $attrs));
    }

    public function test_no_api_token_never_marks_sent_and_excludes_simulated_rows(): void
    {
        $member = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Rahul', 'phone' => '9820012345']);
        $sub = MemberMembership::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'member_id' => $member->id,
            'membership_plan_id' => $this->planA->id,
            'start_date' => now()->subDays(10)->toDateString(),
            'end_date' => now()->addDays(20)->toDateString(),
            'price_paid' => 500,
            'discount_amount' => 0,
            'status' => 'active',
        ]);
        $invoice = Invoice::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'member_id' => $member->id,
            'member_membership_id' => $sub->id,
            'invoice_number' => 'INV-SIM-1',
            'invoice_date' => now()->subDays(5)->toDateString(),
            'due_date' => now()->subDays(3)->toDateString(),
            'original_amount' => 1500,
            'discount_amount' => 0,
            'tax_amount' => 0,
            'final_amount' => 1500,
            'paid_amount' => 500,
            'balance_due' => 1000,
            'status' => 'partially_paid',
        ]);

        // Pre-existing WA-SIM log row -> converted cleanly to simulated when migration logic runs
        WhatsAppLog::withoutGlobalScopes()->create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'recipient_phone' => '919820012345',
            'recipient_name' => 'Rahul',
            'category' => 'welcome',
            'message_body' => 'Old simulated',
            'status' => 'simulated',
            'provider_message_id' => 'WA-SIM-20261201-ABC123',
        ]);

        $sendRes = $this->actingAs($this->ownerA)->postJson('/api/whatsapp/send', [
            'category' => 'welcome',
            'recipient_phone' => '9820012345',
            'recipient_name' => 'Rahul',
            'variables' => ['member_name' => 'Rahul', 'member_code' => $member->member_code, 'plan_name' => 'Monthly', 'expiry_date' => '2026-12-31'],
        ]);
        $sendRes->assertStatus(201)
            ->assertJsonPath('mode', 'link')
            ->assertJsonPath('log.status', 'opened');

        $remRes = $this->actingAs($this->ownerA)->postJson("/api/pending-payments/{$invoice->id}/reminder", []);
        $remRes->assertStatus(200)
            ->assertJsonPath('status', 'opened');
        $this->assertStringContainsString('https://wa.me/919820012345', $remRes->json('wa_url'));
        $this->assertDatabaseCount('payment_reminders', 0);

        $logsRes = $this->actingAs($this->ownerA)->getJson('/api/whatsapp/logs');
        $logsRes->assertStatus(200)
            ->assertJsonPath('summary.total_messages', 1)
            ->assertJsonPath('summary.delivered', 0);
    }

    public function test_exact_day_rules_fire_plan_ending_ended_and_winback(): void
    {
        // Carbon 3 returns float day counts; these rules compare exact days and once never fired.
        $today = Carbon::now('Asia/Kolkata')->startOfDay();
        $sub = fn (Member $m, int $startOffset, int $endOffset) => MemberMembership::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m->id,
            'membership_plan_id' => $this->planA->id,
            'start_date' => $today->copy()->addDays($startOffset)->toDateString(),
            'end_date' => $today->copy()->addDays($endOffset)->toDateString(),
            'price_paid' => 1500, 'status' => 'active',
        ]);

        $ending = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Ending']);
        $sub($ending, -27, 3);
        $endsToday = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'EndsToday']);
        $sub($endsToday, -30, 0);
        $lapsed = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Lapsed']);
        $sub($lapsed, -37, -7);

        $items = collect($this->actingAs($this->ownerA)->getJson('/api/reminders/run')->assertOk()->json('items'));

        $ruleOf = fn (Member $m) => $items->firstWhere('member_id', $m->id)['rule_key'] ?? null;
        $this->assertSame('plan_ending', $ruleOf($ending));
        $this->assertSame(3, $items->firstWhere('member_id', $ending->id)['reason_days']);
        $this->assertSame('plan_ended', $ruleOf($endsToday));
        $this->assertSame('winback', $ruleOf($lapsed));
    }

    public function test_run_pages_with_limit_counts_remaining_and_focuses_a_member(): void
    {
        $today = Carbon::now('Asia/Kolkata')->startOfDay();
        $due = [];
        foreach (['Asha', 'Bala', 'Chitra'] as $name) {
            $m = $this->makeMember($this->gymA, $this->branchA, ['first_name' => $name]);
            MemberMembership::create([
                'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $m->id,
                'membership_plan_id' => $this->planA->id,
                'start_date' => $today->copy()->subDays(27)->toDateString(),
                'end_date' => $today->copy()->addDays(3)->toDateString(),
                'price_paid' => 1500, 'status' => 'active',
            ]);
            $due[] = $m;
        }

        $full = $this->actingAs($this->ownerA)->getJson('/api/reminders/run')->assertOk();
        $this->assertCount(3, $full->json('items'));
        $this->assertSame(3, $full->json('remaining'));

        $page = $this->actingAs($this->ownerA)->getJson('/api/reminders/run?limit=2')->assertOk();
        $this->assertSame(array_slice($full->json('items'), 0, 2), $page->json('items'));
        $this->assertSame(3, $page->json('remaining'));
        $this->assertSame($full->json('total'), $page->json('total'));

        $focused = $this->actingAs($this->ownerA)->getJson("/api/reminders/run?limit=1&focus_member_id={$due[2]->id}")->assertOk();
        $this->assertSame($due[2]->id, $focused->json('items.0.member_id'));

        $this->actingAs($this->ownerA)->getJson('/api/reminders/run?limit=0')->assertStatus(422);
    }

    public function test_run_list_rules_exclusions_cooldown_and_priority(): void
    {
        $today = Carbon::now('Asia/Kolkata')->startOfDay();

        // 1. Due AND plan ending -> must appear ONCE with due rule (highest priority)
        $mDueAndEnding = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'DueEnding']);
        $sub1 = MemberMembership::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mDueAndEnding->id,
            'membership_plan_id' => $this->planA->id, 'start_date' => $today->copy()->subDays(27)->toDateString(),
            'end_date' => $today->copy()->addDays(3)->toDateString(), 'price_paid' => 500, 'status' => 'active',
        ]);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mDueAndEnding->id,
            'member_membership_id' => $sub1->id, 'invoice_number' => 'INV-R1', 'invoice_date' => $today->copy()->subDays(4)->toDateString(),
            'due_date' => $today->copy()->subDays(3)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 500, 'balance_due' => 1000, 'status' => 'partially_paid',
        ]);

        // 2. Paid in full, not ending, visited yesterday -> excluded
        $mPaid = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'PaidOk']);
        MemberMembership::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mPaid->id,
            'membership_plan_id' => $this->planA->id, 'start_date' => $today->copy()->subDays(10)->toDateString(),
            'end_date' => $today->copy()->addDays(20)->toDateString(), 'price_paid' => 1500, 'status' => 'active',
        ]);
        DB::table('attendance_logs')->insert([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mPaid->id,
            'check_in_at' => $today->copy()->subDay(), 'method' => 'manual', 'created_at' => now(), 'updated_at' => now(),
        ]);

        // 3. Frozen member with due -> excluded
        $mFrozen = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'FrozenUser', 'status' => 'frozen']);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mFrozen->id,
            'invoice_number' => 'INV-FRZ', 'invoice_date' => $today->copy()->subDays(5)->toDateString(),
            'due_date' => $today->copy()->subDays(3)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 0, 'balance_due' => 1500, 'status' => 'unpaid',
        ]);

        // 4. Do not message opted-out member (set via endpoint as in real app) -> excluded
        $mOptOut = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'OptOut']);
        $this->actingAs($this->ownerA)
            ->putJson("/api/members/{$mOptOut->id}/do-not-message", ['do_not_message' => true])
            ->assertOk()
            ->assertJsonPath('do_not_message', true);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mOptOut->id,
            'invoice_number' => 'INV-OPT', 'invoice_date' => $today->copy()->subDays(5)->toDateString(),
            'due_date' => $today->copy()->subDays(3)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 0, 'balance_due' => 1500, 'status' => 'unpaid',
        ]);

        // 5. Messaged 2 days ago -> excluded by 3-day cooldown
        $mRecent = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Recent2d']);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mRecent->id,
            'invoice_number' => 'INV-REC2', 'invoice_date' => $today->copy()->subDays(6)->toDateString(),
            'due_date' => $today->copy()->subDays(4)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 0, 'balance_due' => 1500, 'status' => 'unpaid',
        ]);
        DB::table('reminder_sends')->insert([
            'gym_id' => $this->gymA->id, 'member_id' => $mRecent->id, 'rule_key' => 'due_after',
            'phone' => $mRecent->phone, 'language' => 'en', 'message' => 'Old', 'channel' => 'wa_link',
            'status' => 'confirmed', 'created_at' => now()->subDays(2), 'updated_at' => now()->subDays(2),
        ]);

        // 6. Messaged 4 days ago -> included
        $mOld = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Old4d']);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mOld->id,
            'invoice_number' => 'INV-OLD4', 'invoice_date' => $today->copy()->subDays(10)->toDateString(),
            'due_date' => $today->copy()->subDays(7)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 0, 'balance_due' => 1500, 'status' => 'unpaid',
        ]);
        DB::table('reminder_sends')->insert([
            'gym_id' => $this->gymA->id, 'member_id' => $mOld->id, 'rule_key' => 'due_after',
            'phone' => $mOld->phone, 'language' => 'en', 'message' => 'Old', 'channel' => 'wa_link',
            'status' => 'confirmed', 'created_at' => now()->subDays(4), 'updated_at' => now()->subDays(4),
        ]);

        $this->actingAs($this->ownerA)->getJson('/api/reminders/rules')->assertOk();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $res = $this->actingAs($this->ownerA)->getJson('/api/reminders/run');
        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $res->assertStatus(200);
        $this->assertLessThanOrEqual(8, count($queries));

        $items = collect($res->json('items'));
        $memberIds = $items->pluck('member_id')->all();

        $this->assertContains($mDueAndEnding->id, $memberIds);
        $this->assertContains($mOld->id, $memberIds);
        $this->assertNotContains($mPaid->id, $memberIds);
        $this->assertNotContains($mFrozen->id, $memberIds);
        $this->assertNotContains($mOptOut->id, $memberIds);
        $this->assertNotContains($mRecent->id, $memberIds);

        // Priority: due beats plan_ending (only 1 row for mDueAndEnding)
        $dueRow = $items->firstWhere('member_id', $mDueAndEnding->id);
        $this->assertSame('due_after', $dueRow['rule_key']);
        $this->assertCount(1, $items->where('member_id', $mDueAndEnding->id));
    }

    public function test_open_confirm_wrong_number_and_later_outcomes_plus_tenant_isolation(): void
    {
        $m1 = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Amit', 'phone' => '9820055511']);
        $m2 = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Sunil', 'phone' => '9820055522']);
        $mB = $this->makeMember($this->gymB, $this->branchB, ['first_name' => 'OtherGym', 'phone' => '9820055533']);

        $openRes = $this->actingAs($this->ownerA)->postJson('/api/reminders/open', [
            'member_id' => $m1->id,
            'rule_key' => 'due_today',
            'amount_due' => 1500,
        ]);
        $openRes->assertStatus(201)->assertJsonPath('status', 'opened');
        $sendId1 = $openRes->json('id');

        // Confirm first reminder
        $this->actingAs($this->ownerA)
            ->postJson("/api/reminders/{$sendId1}/result", ['result' => 'confirmed'])
            ->assertStatus(200)
            ->assertJsonPath('status', 'confirmed');

        // Wrong number creates "Fix phone number" action item
        $openRes2 = $this->actingAs($this->ownerA)->postJson('/api/reminders/open', [
            'member_id' => $m2->id,
            'rule_key' => 'absent',
        ]);
        $sendId2 = $openRes2->json('id');
        $wrongRes = $this->actingAs($this->ownerA)
            ->postJson("/api/reminders/{$sendId2}/result", ['result' => 'wrong_number']);
        $wrongRes->assertStatus(200)->assertJsonPath('status', 'wrong_number');
        $this->assertDatabaseHas('action_items', [
            'gym_id' => $this->gymA->id,
            'type' => 'fix_phone_number',
            'reference_id' => $m2->id,
        ]);

        // Gym B owner gets 404 trying to update Gym A's reminder or do_not_message
        $this->actingAs($this->ownerB)
            ->postJson("/api/reminders/{$sendId1}/result", ['result' => 'skipped'])
            ->assertStatus(404);
        $this->actingAs($this->ownerB)
            ->putJson("/api/members/{$m1->id}/do-not-message", ['do_not_message' => true])
            ->assertStatus(404);
        $this->assertNotContains($mB->id, collect($this->actingAs($this->ownerA)->getJson('/api/reminders/run')->json('items'))->pluck('member_id')->all());
    }

    public function test_quiet_hours_api_queue_and_no_duplicates(): void
    {
        Http::fake([
            'https://graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid.test.123']]], 200),
        ]);

        $settings = $this->gymA->settings ?? [];
        $settings['whatsapp_api'] = [
            'enabled' => true,
            'phone_number_id' => '999888777',
            'access_token_encrypted' => Crypt::encryptString('secret-meta-token'),
            'template_names' => ['due_after' => 'fee_due_notice'],
        ];
        $this->gymA->update(['settings' => $settings]);

        $member = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'Vikram']);
        Invoice::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $member->id,
            'invoice_number' => 'INV-API-1', 'invoice_date' => now()->subDays(5)->toDateString(),
            'due_date' => now()->subDays(3)->toDateString(), 'original_amount' => 1500, 'final_amount' => 1500,
            'paid_amount' => 0, 'balance_due' => 1500, 'status' => 'unpaid',
        ]);

        // 21:00 IST -> quiet hours -> queues nothing
        Artisan::call('gym:queue-reminders', [
            '--gym_id' => $this->gymA->id,
            '--at' => now('Asia/Kolkata')->format('Y-m-d') . ' 21:00:00',
        ]);
        $this->assertDatabaseCount('reminder_sends', 0);

        // 10:00 IST -> inside hours -> queues & dispatches once
        Artisan::call('gym:queue-reminders', [
            '--gym_id' => $this->gymA->id,
            '--at' => now('Asia/Kolkata')->format('Y-m-d') . ' 10:00:00',
        ]);
        $this->assertDatabaseCount('reminder_sends', 1);
        $this->assertDatabaseHas('reminder_sends', [
            'gym_id' => $this->gymA->id,
            'member_id' => $member->id,
            'channel' => 'api',
            'status' => 'sent',
        ]);

        // Running command twice at 10:00 -> creates zero duplicates
        Artisan::call('gym:queue-reminders', [
            '--gym_id' => $this->gymA->id,
            '--at' => now('Asia/Kolkata')->format('Y-m-d') . ' 10:05:00',
        ]);
        $this->assertDatabaseCount('reminder_sends', 1);
    }

    public function test_attributed_revenue_7d_and_action_center_quick_outcome(): void
    {
        $mPaidAfter = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'PaidAfter']);
        $mUnconfirmed = $this->makeMember($this->gymA, $this->branchA, ['first_name' => 'OpenedOnly']);
        $mOtherGym = $this->makeMember($this->gymB, $this->branchB, ['first_name' => 'OtherGym']);

        // Confirmed reminder 2 days ago + payment today -> counts
        DB::table('reminder_sends')->insert([
            'gym_id' => $this->gymA->id, 'member_id' => $mPaidAfter->id, 'rule_key' => 'due_after',
            'phone' => $mPaidAfter->phone, 'language' => 'en', 'message' => 'Hi', 'channel' => 'wa_link',
            'status' => 'confirmed', 'confirmed_at' => now()->subDays(2), 'created_at' => now()->subDays(2), 'updated_at' => now()->subDays(2),
        ]);
        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mPaidAfter->id,
            'receipt_number' => 'REC-7D-1', 'amount' => 1500, 'payment_method' => 'upi',
            'payment_date' => now()->toDateString(), 'status' => 'completed',
        ]);

        // Opened-only reminder (not confirmed) + payment today -> excluded
        DB::table('reminder_sends')->insert([
            'gym_id' => $this->gymA->id, 'member_id' => $mUnconfirmed->id, 'rule_key' => 'due_after',
            'phone' => $mUnconfirmed->phone, 'language' => 'en', 'message' => 'Hi', 'channel' => 'wa_link',
            'status' => 'opened', 'created_at' => now()->subDay(), 'updated_at' => now()->subDay(),
        ]);
        Payment::create([
            'gym_id' => $this->gymA->id, 'branch_id' => $this->branchA->id, 'member_id' => $mUnconfirmed->id,
            'receipt_number' => 'REC-7D-2', 'amount' => 2000, 'payment_method' => 'cash',
            'payment_date' => now()->toDateString(), 'status' => 'completed',
        ]);

        // Gym B confirmed + paid -> excluded from Gym A
        DB::table('reminder_sends')->insert([
            'gym_id' => $this->gymB->id, 'member_id' => $mOtherGym->id, 'rule_key' => 'due_after',
            'phone' => $mOtherGym->phone, 'language' => 'en', 'message' => 'Hi', 'channel' => 'wa_link',
            'status' => 'confirmed', 'confirmed_at' => now()->subDay(), 'created_at' => now()->subDay(), 'updated_at' => now()->subDay(),
        ]);
        Payment::create([
            'gym_id' => $this->gymB->id, 'branch_id' => $this->branchB->id, 'member_id' => $mOtherGym->id,
            'receipt_number' => 'REC-7D-B', 'amount' => 3000, 'payment_method' => 'upi',
            'payment_date' => now()->toDateString(), 'status' => 'completed',
        ]);

        $statsRes = $this->actingAs($this->ownerA)->getJson('/api/reminders/stats');
        $statsRes->assertStatus(200);
        $this->assertEquals(1500.0, (float) $statsRes->json('attributed_revenue_7d'));

        // Action Center quick outcome ("later" pushes due_date +1d and creates reminder_sends later)
        $actionItem = ActionItem::create([
            'gym_id' => $this->gymA->id,
            'branch_id' => $this->branchA->id,
            'type' => 'dues_overdue',
            'severity' => 'critical',
            'title' => 'Due fee for PaidAfter',
            'reference_type' => 'member',
            'reference_id' => $mPaidAfter->id,
            'status' => 'pending',
            'due_date' => now('Asia/Kolkata')->toDateString(),
        ]);

        $this->actingAs($this->ownerA)
            ->postJson("/api/action-center/{$actionItem->id}/outcome", ['outcome' => 'later'])
            ->assertStatus(200);
        $this->assertDatabaseHas('reminder_sends', [
            'gym_id' => $this->gymA->id,
            'action_item_id' => $actionItem->id,
            'status' => 'later',
        ]);
    }
}
