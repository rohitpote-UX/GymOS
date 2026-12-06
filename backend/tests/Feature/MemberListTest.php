<?php

namespace Tests\Feature;

use App\Models\AttendanceLog;
use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\User;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MemberListTest extends TestCase
{
    use RefreshDatabase;

    private const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    private Gym $gym;
    private Branch $branch;
    private Branch $otherBranch;
    private User $owner;
    private User $trainer;
    private MembershipPlan $plan;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->gym = Gym::create([
            'name' => 'Iron Akhada',
            'slug' => 'iron-akhada',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members', 'attendance', 'finance', 'pt_trainers'],
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Main Branch',
                'code' => 'MAIN',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->otherBranch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'East Branch',
                'code' => 'EAST',
                'is_primary' => false,
                'is_active' => true,
            ]);

            $this->owner = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Owner',
                'email' => 'owner@iron.test',
                'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);

            $this->trainer = User::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'name' => 'Coach Vikram',
                'email' => 'trainer@iron.test',
                'password' => 'password123',
                'role' => User::ROLE_TRAINER,
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'name' => 'Monthly Iron',
                'duration_days' => 30,
                'price' => 1500,
                'is_active' => true,
            ]);
        });
    }

    private function createMember(array $attrs = []): Member
    {
        static $seq = 100;
        $seq++;

        return CurrentGym::run($this->gym, function () use ($attrs, $seq) {
            return Member::create(array_merge([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'assigned_trainer_id' => $this->trainer->id,
                'member_code' => 'MEM-' . $seq,
                'first_name' => 'Member' . $seq,
                'last_name' => 'Test',
                'phone' => '98200' . str_pad((string) $seq, 5, '0', STR_PAD_LEFT),
                'status' => 'active',
                'joined_date' => now()->subDays(25)->toDateString(),
                'outstanding_balance' => 0,
            ], $attrs));
        });
    }

    private function addMembership(Member $member, string $start, string $end, string $status = 'active'): MemberMembership
    {
        return CurrentGym::run($this->gym, function () use ($member, $start, $end, $status) {
            return MemberMembership::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $member->primary_branch_id,
                'member_id' => $member->id,
                'membership_plan_id' => $this->plan->id,
                'start_date' => $start,
                'end_date' => $end,
                'status' => $status,
                'total_price' => 1500,
                'discount_amount' => 0,
                'final_price' => 1500,
                'price_paid' => 1500,
                'balance_due' => 0,
            ]);
        });
    }

    public function test_all_filters_return_exact_members_and_matching_counts(): void
    {
        $today = now();

        // 1. Healthy active member (visited yesterday)
        $healthy = $this->createMember(['first_name' => 'Healthy', 'joined_date' => $today->copy()->subDays(30)->toDateString()]);
        $this->addMembership($healthy, $today->copy()->subDays(10)->toDateString(), $today->copy()->addDays(20)->toDateString(), 'active');
        CurrentGym::run($this->gym, fn () => AttendanceLog::create([
            'gym_id' => $this->gym->id,
            'branch_id' => $this->branch->id,
            'member_id' => $healthy->id,
            'check_in_at' => $today->copy()->subDay(),
            'method' => 'manual',
        ]));

        // 2. Due member
        $dueMember = $this->createMember(['first_name' => 'DueGuy', 'outstanding_balance' => 600]);
        $this->addMembership($dueMember, $today->copy()->subDays(5)->toDateString(), $today->copy()->addDays(25)->toDateString(), 'active');
        CurrentGym::run($this->gym, fn () => AttendanceLog::create([
            'gym_id' => $this->gym->id,
            'branch_id' => $this->branch->id,
            'member_id' => $dueMember->id,
            'check_in_at' => $today->copy()->subDays(2),
            'method' => 'manual',
        ]));

        // 3. Ending soon member (ends in 3 days)
        $endingMember = $this->createMember(['first_name' => 'EndingSoon']);
        $this->addMembership($endingMember, $today->copy()->subDays(27)->toDateString(), $today->copy()->addDays(3)->toDateString(), 'active');
        CurrentGym::run($this->gym, fn () => AttendanceLog::create([
            'gym_id' => $this->gym->id,
            'branch_id' => $this->branch->id,
            'member_id' => $endingMember->id,
            'check_in_at' => $today->copy(),
            'method' => 'manual',
        ]));

        // 4. Expired member
        $expiredMember = $this->createMember(['first_name' => 'ExpiredGuy', 'status' => 'expired']);
        $this->addMembership($expiredMember, $today->copy()->subDays(40)->toDateString(), $today->copy()->subDays(10)->toDateString(), 'expired');

        // 5. Absent 10+ days member
        $absentMember = $this->createMember(['first_name' => 'AbsentGuy', 'joined_date' => $today->copy()->subDays(30)->toDateString()]);
        $this->addMembership($absentMember, $today->copy()->subDays(15)->toDateString(), $today->copy()->addDays(15)->toDateString(), 'active');
        CurrentGym::run($this->gym, fn () => AttendanceLog::create([
            'gym_id' => $this->gym->id,
            'branch_id' => $this->branch->id,
            'member_id' => $absentMember->id,
            'check_in_at' => $today->copy()->subDays(12),
            'method' => 'manual',
        ]));

        // 6. New joiner (last 7 days)
        $newMember = $this->createMember(['first_name' => 'NewJoiner', 'joined_date' => $today->copy()->subDays(2)->toDateString()]);
        $this->addMembership($newMember, $today->copy()->subDays(2)->toDateString(), $today->copy()->addDays(28)->toDateString(), 'active');

        // 7. Frozen member
        $frozenMember = $this->createMember(['first_name' => 'FrozenGuy', 'status' => 'frozen']);
        $this->addMembership($frozenMember, $today->copy()->subDays(10)->toDateString(), $today->copy()->addDays(20)->toDateString(), 'frozen');

        // 8. Another branch member (should NOT appear for branch 1)
        $this->createMember(['first_name' => 'EastBranch', 'primary_branch_id' => $this->otherBranch->id]);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $countsRes = $this->actingAs($this->owner)
            ->getJson("/api/members/counts?branch_id={$this->branch->id}")
            ->assertOk();
        $countsQueries = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(8, $countsQueries);
        $countsRes->assertJson([
            'all' => 7,
            'due' => 1,
            'ending' => 1,
            'expired' => 1,
            'absent' => 1,
            'new' => 1,
            'frozen' => 1,
        ]);

        // Verify cached hit executes 0 queries on members/member_memberships tables
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($this->owner)->getJson("/api/members/counts?branch_id={$this->branch->id}")->assertOk();
        $cachedMemberQueries = array_filter(
            DB::getQueryLog(),
            fn (array $q) => str_contains($q['query'], 'members')
        );
        DB::disableQueryLog();
        $this->assertCount(0, $cachedMemberQueries);

        $expectedByFilter = [
            'all' => 7,
            'due' => [$dueMember->id],
            'ending' => [$endingMember->id],
            'expired' => [$expiredMember->id],
            'absent' => [$absentMember->id],
            'new' => [$newMember->id],
            'frozen' => [$frozenMember->id],
        ];

        foreach ($expectedByFilter as $filter => $expected) {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $res = $this->actingAs($this->owner)
                ->getJson("/api/members?branch_id={$this->branch->id}&filter={$filter}")
                ->assertOk();
            $listQueries = count(DB::getQueryLog());
            DB::disableQueryLog();

            $this->assertLessThanOrEqual(8, $listQueries, "Filter {$filter} exceeded 8 queries ({$listQueries})");

            if (is_int($expected)) {
                $this->assertCount($expected, $res->json('data'));
            } else {
                $ids = array_column($res->json('data'), 'id');
                $this->assertSame($expected, $ids, "Mismatch for filter={$filter}");
            }
        }
    }

    public function test_search_normalizes_phone_and_orders_exact_code_then_phone_suffix_then_name(): void
    {
        $nameMatch = $this->createMember([
            'member_code' => 'MEM-0001',
            'first_name' => 'Rohan4321',
            'phone' => '9811100001',
        ]);
        $phoneSuffix = $this->createMember([
            'member_code' => 'MEM-0002',
            'first_name' => 'Kiran',
            'phone' => '9820004321',
        ]);
        $codeExact = $this->createMember([
            'member_code' => 'MEM-4321',
            'first_name' => 'Vikram',
            'phone' => '9811100009',
        ]);
        $formattedPhone = $this->createMember([
            'member_code' => 'MEM-0004',
            'first_name' => 'Meera',
            'phone' => '9876543210',
        ]);

        // Token '4321': exact code vs phone suffix vs name? Wait: MEM-4321 is code, wait if query is '4321':
        // MEM-4321 starts/ends with 4321; exact code match triggers when query equals member_code.
        // Test exact code match 'MEM-0002' vs another name with 'MEM-0002'
        $nameWithCode = $this->createMember([
            'member_code' => 'MEM-0099',
            'first_name' => 'MEM-0002 Copy',
            'phone' => '9811199999',
        ]);

        $exactRes = $this->actingAs($this->owner)
            ->getJson("/api/members?branch_id={$this->branch->id}&search=MEM-0002")
            ->assertOk();
        $this->assertSame([$phoneSuffix->id, $nameWithCode->id], array_column($exactRes->json('data'), 'id'));

        $suffixRes = $this->actingAs($this->owner)
            ->getJson("/api/members?branch_id={$this->branch->id}&search=4321")
            ->assertOk();
        $ids = array_column($suffixRes->json('data'), 'id');
        $this->assertSame($phoneSuffix->id, $ids[0]);
        $this->assertContains($nameMatch->id, $ids);
        $this->assertContains($codeExact->id, $ids);

        // Normalized formatted phone (+91 98765 43210) matches stored 9876543210
        $phoneRes = $this->actingAs($this->owner)
            ->getJson("/api/members?branch_id={$this->branch->id}&search=" . urlencode('+91 98765-43210'))
            ->assertOk();
        $this->assertSame([$formattedPhone->id], array_column($phoneRes->json('data'), 'id'));
    }

    public function test_list_omits_photo_data_stays_under_25kb_and_8_queries(): void
    {
        $hugeBlob = 'data:image/png;base64,' . str_repeat('A', 60000);
        for ($i = 0; $i < 20; $i++) {
            $m = $this->createMember([
                'photo_data' => $hugeBlob,
                'photo_path' => "members/{$this->gym->id}/avatar-{$i}.webp",
            ]);
            $this->addMembership($m, now()->toDateString(), now()->addDays(20)->toDateString(), 'active');
        }

        DB::flushQueryLog();
        DB::enableQueryLog();
        $res = $this->actingAs($this->owner)
            ->getJson("/api/members?branch_id={$this->branch->id}&per_page=20")
            ->assertOk();
        $queryCount = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(8, $queryCount);
        $this->assertCount(20, $res->json('data'));

        $raw = $res->getContent();
        $this->assertLessThanOrEqual(25 * 1024, strlen($raw));
        $this->assertStringNotContainsString('photo_data', $raw);
        $this->assertArrayHasKey('photo_url', $res->json('data.0'));
        $this->assertArrayHasKey('days_left', $res->json('data.0'));
        $this->assertArrayHasKey('valid_today', $res->json('data.0'));
        $this->assertArrayHasKey('due', $res->json('data.0'));
        $this->assertArrayHasKey('trainer_name', $res->json('data.0'));
        $this->assertArrayHasKey('branch_name', $res->json('data.0'));
    }

    public function test_show_bounds_collections_and_returns_due_breakdown_and_days_left(): void
    {
        $member = $this->createMember(['outstanding_balance' => 800]);

        CurrentGym::run($this->gym, function () use ($member) {
            for ($i = 0; $i < 15; $i++) {
                MemberMembership::create([
                    'gym_id' => $this->gym->id,
                    'branch_id' => $this->branch->id,
                    'member_id' => $member->id,
                    'membership_plan_id' => $this->plan->id,
                    'start_date' => now()->subDays(30 - $i)->toDateString(),
                    'end_date' => now()->addDays(10 + $i)->toDateString(),
                    'status' => $i === 14 ? 'active' : 'expired',
                    'total_price' => 1500,
                    'final_price' => 1500,
                    'price_paid' => 1500,
                    'balance_due' => 0,
                ]);
            }

            Invoice::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $member->id,
                'invoice_number' => 'INV-9001',
                'subtotal' => 1500,
                'discount_amount' => 0,
                'tax_amount' => 0,
                'total_amount' => 1500,
                'paid_amount' => 700,
                'balance_due' => 800,
                'status' => 'partially_paid',
                'invoice_date' => now()->toDateString(),
                'due_date' => now()->addDays(7)->toDateString(),
            ]);

            for ($p = 0; $p < 35; $p++) {
                Payment::create([
                    'gym_id' => $this->gym->id,
                    'branch_id' => $this->branch->id,
                    'member_id' => $member->id,
                    'receipt_number' => 'RCP-' . (1000 + $p),
                    'amount' => 100,
                    'type' => 'payment',
                    'payment_method' => 'cash',
                    'status' => 'completed',
                    'payment_date' => now(),
                ]);
            }
        });

        $res = $this->actingAs($this->owner)
            ->getJson("/api/members/{$member->id}")
            ->assertOk();

        $this->assertCount(12, $res->json('memberships'));
        $this->assertCount(30, $res->json('payments'));
        $this->assertSame(35, $res->json('payments_total'));
        $this->assertEquals(800, $res->json('due_breakdown.membership'));
        $this->assertEquals(800, $res->json('due_breakdown.total'));
        $this->assertGreaterThanOrEqual(20, $res->json('days_left'));
    }

    public function test_tenant_isolation_and_trainer_permissions(): void
    {
        $member = $this->createMember();

        $otherGym = Gym::create([
            'name' => 'Other Akhada',
            'slug' => 'other-akhada',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['overview', 'members'],
        ]);
        $otherOwner = CurrentGym::run($otherGym, function () use ($otherGym) {
            $b = Branch::create([
                'gym_id' => $otherGym->id,
                'name' => 'Other Branch',
                'code' => 'OTH',
                'is_primary' => true,
                'is_active' => true,
            ]);
            return User::create([
                'gym_id' => $otherGym->id,
                'primary_branch_id' => $b->id,
                'name' => 'Other Owner',
                'email' => 'owner@other.test',
                'password' => 'password123',
                'role' => User::ROLE_GYM_OWNER,
                'is_active' => true,
            ]);
        });

        $this->actingAs($otherOwner)->getJson('/api/members')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($otherOwner)->getJson('/api/members/counts')->assertOk()->assertJson(['all' => 0]);
        $this->actingAs($otherOwner)->getJson("/api/members/{$member->id}")->assertNotFound();
        $this->actingAs($otherOwner)->postJson("/api/members/{$member->id}/photo", ['photo_data' => 'data:image/png;base64,' . self::TINY_PNG_BASE64])->assertNotFound();

        // Trainer gets 200 on list & counts, 403 on store
        $this->actingAs($this->trainer)->getJson("/api/members?branch_id={$this->branch->id}")->assertOk();
        $this->actingAs($this->trainer)->getJson("/api/members/counts?branch_id={$this->branch->id}")->assertOk();
        $this->actingAs($this->trainer)->postJson('/api/members', [
            'first_name' => 'Blocked',
            'phone' => '9820012345',
        ])->assertForbidden();
    }

    public function test_photo_upload_saves_to_public_disk_and_returns_photo_url(): void
    {
        Storage::fake('public');
        $member = $this->createMember();

        $file = UploadedFile::fake()->createWithContent('avatar.png', base64_decode(self::TINY_PNG_BASE64));

        $res = $this->actingAs($this->owner)
            ->postJson("/api/members/{$member->id}/photo", ['image' => $file])
            ->assertOk();

        $member->refresh();
        $this->assertNotNull($member->photo_path);
        $this->assertStringStartsWith("members/{$this->gym->id}/{$member->id}-", $member->photo_path);
        $this->assertNotEmpty($res->json('photo_url'));
        Storage::disk('public')->assertExists($member->photo_path);

        // Reject >2MB file
        $oversized = UploadedFile::fake()->create('huge.png', 2500, 'image/png');
        $this->actingAs($this->owner)
            ->postJson("/api/members/{$member->id}/photo", ['image' => $oversized])
            ->assertUnprocessable();
    }

    public function test_move_photos_to_storage_dry_run_and_apply_preserves_photo_data(): void
    {
        Storage::fake('public');
        $dataUri = 'data:image/png;base64,' . self::TINY_PNG_BASE64;
        $member = $this->createMember(['photo_data' => $dataUri, 'photo_path' => null]);

        Artisan::call('members:move-photos-to-storage');
        $member->refresh();
        $this->assertNull($member->photo_path);
        $this->assertEmpty(Storage::disk('public')->allFiles());

        Artisan::call('members:move-photos-to-storage', ['--apply' => true]);
        $member->refresh();
        $this->assertNotNull($member->photo_path);
        $this->assertSame($dataUri, $member->photo_data);
        Storage::disk('public')->assertExists($member->photo_path);
    }
}
