<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\Product;
use App\Models\SaasPlan;
use App\Models\SupportTicket;
use App\Models\SupportTicketMessage;
use App\Models\User;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RolePermissionTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gym;
    protected Branch $branch;
    protected MembershipPlan $plan;
    protected Member $memberA;
    protected Member $memberB;

    protected User $owner;
    protected User $branchManager;
    protected User $frontDesk;
    protected User $receptionist;
    protected User $accountant;
    protected User $inventoryManager;
    protected User $trainer;
    protected User $memberUserA;
    protected User $memberUserB;
    protected User $unlinkedMemberUser;

    protected function setUp(): void
    {
        parent::setUp();

        $saasPlan = SaasPlan::create([
            'name' => 'Enterprise',
            'code' => 'enterprise',
            'price' => 9999.00,
            'interval' => 'year',
            'branch_limit' => 10,
            'member_limit' => 10000,
            'features' => ['all'],
            'is_active' => true,
        ]);

        $this->gym = Gym::create([
            'name' => 'RoleTest Gym',
            'slug' => 'roletest-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'saas_plan_id' => $saasPlan->id,
            'subscription_expires_at' => now()->addYear(),
            'modules' => [
                'attendance',
                'finance',
                'pt_trainers',
                'leads_crm',
                'pos_inventory',
                'whatsapp',
                'ai_advisor',
            ],
        ]);

        CurrentGym::run($this->gym, function () {
            $this->branch = Branch::create([
                'gym_id' => $this->gym->id,
                'name' => 'Main Branch',
                'code' => 'MAIN-01',
                'is_primary' => true,
                'is_active' => true,
            ]);

            $this->owner = $this->makeUser('Owner', 'owner@role.test', '9800000001', 'gym_owner');
            $this->branchManager = $this->makeUser('Manager', 'manager@role.test', '9800000002', 'branch_manager');
            $this->frontDesk = $this->makeUser('Front Desk', 'frontdesk@role.test', '9800000003', 'front_desk');
            $this->receptionist = $this->makeUser('Receptionist', 'receptionist@role.test', '9800000004', 'front_desk');
            $this->receptionist->role = 'receptionist';
            $this->accountant = $this->makeUser('Accountant', 'accountant@role.test', '9800000005', 'accountant');
            $this->inventoryManager = $this->makeUser('Inventory', 'inventory@role.test', '9800000006', 'inventory_manager');
            $this->trainer = $this->makeUser('Trainer', 'trainer@role.test', '9800000007', 'trainer');

            $this->memberA = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-A01',
                'first_name' => 'Aarav',
                'last_name' => 'Patil',
                'phone' => '9811111111',
                'email' => 'aarav@role.test',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);

            $this->memberB = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-B02',
                'first_name' => 'Bhavna',
                'last_name' => 'Joshi',
                'phone' => '9822222222',
                'email' => 'bhavna@role.test',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);

            $this->memberUserA = $this->makeUser('Aarav', 'aarav@role.test', '9811111111', 'member');
            $this->memberUserB = $this->makeUser('Bhavna', 'bhavna@role.test', '9822222222', 'member');
            $this->unlinkedMemberUser = $this->makeUser('Ghost', 'ghost@role.test', '9899999999', 'member');

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'Gold Plan',
                'price' => 3000.00,
                'duration_days' => 90,
                'category' => 'quarterly',
                'is_active' => true,
            ]);
        });
    }

    protected function makeUser(string $name, string $email, string $phone, string $role): User
    {
        return User::create([
            'gym_id' => $this->gym->id,
            'primary_branch_id' => $this->branch->id,
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => bcrypt('password123'),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    public function test_hole_01_member_blocked_from_staff_and_admin_endpoints(): void
    {
        $routes = [
            ['GET', '/api/members'],
            ['GET', '/api/payments'],
            ['GET', '/api/staff'],
            ['GET', '/api/settings'],
            ['GET', '/api/reports/monthly'],
            ['GET', '/api/owner-dashboard'],
            ['GET', '/api/audit-logs'],
        ];

        foreach ($routes as [$method, $uri]) {
            $res = $this->actingAs($this->memberUserA)->json($method, $uri);
            $res->assertStatus(403, "Expected 403 for member on {$method} {$uri}")
                ->assertJsonPath('code', 'forbidden');
        }

        $putRes = $this->actingAs($this->memberUserA)->putJson("/api/members/{$this->memberB->id}", [
            'first_name' => 'Hacked',
        ]);
        $putRes->assertStatus(403)->assertJsonPath('code', 'forbidden');
    }

    public function test_hole_02_trainer_blocked_from_financial_reports_and_expenses(): void
    {
        $this->actingAs($this->trainer)
            ->getJson('/api/reports/monthly')
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        $this->actingAs($this->trainer)
            ->postJson('/api/expenses', [
                'category' => 'utilities',
                'title' => 'Fake Expense',
                'amount' => 500,
                'expense_date' => now()->toDateString(),
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');
    }

    public function test_hole_03_front_desk_cannot_escalate_role_reset_owner_or_update_settings(): void
    {
        // Privilege escalation via PUT /api/staff/{self}
        $this->actingAs($this->frontDesk)
            ->putJson("/api/staff/{$this->frontDesk->id}", [
                'role' => 'gym_owner',
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        $this->assertEquals('front_desk', $this->frontDesk->fresh()->role);

        // Reset owner password
        $this->actingAs($this->frontDesk)
            ->putJson("/api/staff/{$this->owner->id}", [
                'password' => 'newpass123',
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        // Edit gym settings
        $this->actingAs($this->frontDesk)
            ->putJson('/api/settings', [
                'name' => 'Hacked Gym',
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');
    }

    public function test_hole_04_unlinked_member_gets_404_instead_of_first_member_profile(): void
    {
        $this->actingAs($this->unlinkedMemberUser)
            ->getJson('/api/member-portal/profile')
            ->assertStatus(404);
    }

    public function test_hole_05_member_ticket_isolation_internal_notes_and_status_lock(): void
    {
        [$ticketA, $ticketB] = CurrentGym::run($this->gym, function () {
            $ticketA = SupportTicket::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'ticket_number' => 'TKT-2026-00001',
                'scope' => 'gym_member',
                'member_id' => $this->memberA->id,
                'category' => 'billing',
                'priority' => 'medium',
                'subject' => 'Locker Issue',
                'description' => 'Need locker key',
                'status' => 'open',
                'created_by_user_id' => $this->memberUserA->id,
            ]);

            SupportTicketMessage::create([
                'support_ticket_id' => $ticketA->id,
                'user_id' => $this->owner->id,
                'is_internal_note' => true,
                'message' => 'SECRET STAFF NOTE',
            ]);

            $ticketB = SupportTicket::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'ticket_number' => 'TKT-2026-00002',
                'scope' => 'gym_member',
                'member_id' => $this->memberB->id,
                'category' => 'equipment',
                'priority' => 'high',
                'subject' => 'Bhavna Private Ticket',
                'description' => 'Private complaint',
                'status' => 'open',
                'created_by_user_id' => $this->memberUserB->id,
            ]);

            SupportTicket::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'ticket_number' => 'SAAS-TKT-2026-00001',
                'scope' => 'saas_platform',
                'category' => 'billing',
                'priority' => 'high',
                'subject' => 'SaaS Billing Query',
                'description' => 'Platform invoice question',
                'status' => 'open',
                'created_by_user_id' => $this->owner->id,
            ]);

            return [$ticketA, $ticketB];
        });

        // Member A index must not contain Member B's ticket
        $indexRes = $this->actingAs($this->memberUserA)->getJson('/api/support-tickets');
        $indexRes->assertStatus(200);
        $ids = collect($indexRes->json('tickets.data'))->pluck('id')->all();
        $this->assertContains($ticketA->id, $ids);
        $this->assertNotContains($ticketB->id, $ids);

        // Member A cannot view Member B's ticket (404)
        $this->actingAs($this->memberUserA)
            ->getJson("/api/support-tickets/{$ticketB->id}")
            ->assertStatus(404);

        // Member A cannot reply to Member B's ticket (404)
        $this->actingAs($this->memberUserA)
            ->postJson("/api/support-tickets/{$ticketB->id}/messages", [
                'message' => 'Spoofed reply',
            ])
            ->assertStatus(404);

        // Member A cannot post an internal note on own ticket (403)
        $this->actingAs($this->memberUserA)
            ->postJson("/api/support-tickets/{$ticketA->id}/messages", [
                'message' => 'Trying internal note',
                'is_internal_note' => true,
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        // Member A cannot see internal notes on own ticket
        $showRes = $this->actingAs($this->memberUserA)
            ->getJson("/api/support-tickets/{$ticketA->id}")
            ->assertStatus(200);
        $messages = collect($showRes->json('ticket.messages'))->pluck('message')->all();
        $this->assertNotContains('SECRET STAFF NOTE', $messages);

        // Member A cannot see saas_platform tickets
        $this->actingAs($this->memberUserA)
            ->getJson('/api/support-tickets?scope=saas_platform')
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        // Member A cannot close a ticket
        $this->actingAs($this->memberUserA)
            ->putJson("/api/support-tickets/{$ticketA->id}/status", ['status' => 'closed'])
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');
    }

    public function test_hole_06_global_search_scoped_and_assign_member_requires_active_trainer(): void
    {
        CurrentGym::run($this->gym, function () {
            Lead::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'SearchAlpha Lead',
                'phone' => '9855555555',
                'status' => 'new',
            ]);

            Product::create([
                'gym_id' => $this->gym->id,
                'name' => 'SearchAlpha Whey',
                'selling_price' => 2500,
                'mrp' => 3000,
                'cost_price' => 1800,
                'tax_percent' => 18,
                'min_stock_alert' => 5,
                'is_active' => true,
            ]);

            Payment::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'member_id' => $this->memberA->id,
                'amount' => 3000,
                'payment_method' => 'cash',
                'payment_date' => now()->toDateString(),
                'receipt_number' => 'SearchAlpha-REC',
                'status' => 'completed',
            ]);
        });

        // Trainer only has members.view among search types; must NOT see leads, products, or payments
        $searchRes = $this->actingAs($this->trainer)->getJson('/api/search?q=SearchAlpha');
        $searchRes->assertStatus(200);
        $this->assertEmpty($searchRes->json('results.leads'));
        $this->assertEmpty($searchRes->json('results.products'));
        $this->assertEmpty($searchRes->json('results.payments'));

        // Assign non-trainer (front_desk) as trainer must fail with 422
        $this->actingAs($this->owner)
            ->postJson("/api/trainers/{$this->frontDesk->id}/assign-member", [
                'member_id' => $this->memberA->id,
                'trainer_id' => $this->frontDesk->id,
            ])
            ->assertStatus(422);
    }

    public function test_role_permission_matrix_across_all_8_roles(): void
    {
        $roles = [
            'member' => $this->memberUserA,
            'trainer' => $this->trainer,
            'front_desk' => $this->frontDesk,
            'receptionist' => $this->receptionist,
            'accountant' => $this->accountant,
            'inventory_manager' => $this->inventoryManager,
            'branch_manager' => $this->branchManager,
            'gym_owner' => $this->owner,
        ];

        // Map each key route to the roles allowed NOT to get 403 (role-middleware/controller permission)
        $matrix = [
            ['GET', '/api/dashboard', ['trainer', 'front_desk', 'receptionist', 'accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['GET', '/api/owner-dashboard', ['branch_manager', 'gym_owner']],
            ['GET', '/api/staff', ['front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['POST', '/api/staff', ['gym_owner']],
            ['GET', '/api/members', ['trainer', 'front_desk', 'receptionist', 'accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['POST', '/api/members', ['front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['GET', '/api/membership-plans', ['member', 'trainer', 'front_desk', 'receptionist', 'accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['POST', '/api/membership-plans', ['gym_owner']],
            ['POST', '/api/member-memberships/1/freeze', ['front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['POST', '/api/workout-plans', ['trainer', 'branch_manager', 'gym_owner']],
            ['POST', '/api/diet-plans', ['trainer', 'branch_manager', 'gym_owner']],
            ['GET', '/api/attendance', ['trainer', 'front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['POST', '/api/attendance/qr-codes', ['branch_manager', 'gym_owner']],
            ['GET', '/api/payments', ['front_desk', 'receptionist', 'accountant', 'branch_manager', 'gym_owner']],
            ['POST', '/api/payments', ['front_desk', 'receptionist', 'accountant', 'branch_manager', 'gym_owner']],
            ['POST', '/api/payments/1/refund', ['branch_manager', 'gym_owner']],
            ['POST', '/api/cash-closings/close', ['front_desk', 'receptionist', 'accountant', 'branch_manager', 'gym_owner']],
            ['POST', '/api/expenses', ['accountant', 'branch_manager', 'gym_owner']],
            ['GET', '/api/reports/monthly', ['accountant', 'branch_manager', 'gym_owner']],
            ['GET', '/api/reports/attendance', ['accountant', 'branch_manager', 'gym_owner']],
            ['POST', '/api/branches', ['gym_owner']],
            ['GET', '/api/leads', ['front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['GET', '/api/products', ['front_desk', 'receptionist', 'accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['POST', '/api/pos/checkout', ['front_desk', 'receptionist', 'accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['POST', '/api/inventory/adjust', ['inventory_manager', 'branch_manager', 'gym_owner']],
            ['GET', '/api/profitability/overview', ['accountant', 'inventory_manager', 'branch_manager', 'gym_owner']],
            ['GET', '/api/whatsapp/templates', ['front_desk', 'receptionist', 'branch_manager', 'gym_owner']],
            ['GET', '/api/ai-advisor/insights', ['branch_manager', 'gym_owner']],
            ['GET', '/api/billing', ['gym_owner']],
            ['PUT', '/api/settings', ['gym_owner']],
            ['GET', '/api/audit-logs', ['gym_owner']],
        ];

        foreach ($matrix as [$method, $uri, $allowedRoles]) {
            foreach ($roles as $roleName => $user) {
                $res = $this->actingAs($user)->json($method, $uri);
                if (in_array($roleName, $allowedRoles, true)) {
                    $this->assertNotEquals(
                        403,
                        $res->status(),
                        "Role {$roleName} unexpectedly received 403 on {$method} {$uri}"
                    );
                } else {
                    $res->assertStatus(403, "Expected 403 for role {$roleName} on {$method} {$uri}")
                        ->assertJsonPath('code', 'forbidden');
                }
            }
        }
    }

    public function test_staff_management_hardening_and_token_revocation(): void
    {
        // Reject restricted custom permissions and unknown keys
        foreach (['staff.manage', 'branches.manage', 'billing.manage', 'settings.edit', 'branding.edit', '*', 'fake.perm'] as $badPerm) {
            $this->actingAs($this->owner)
                ->postJson('/api/staff', [
                    'name' => 'Bad Staff',
                    'email' => 'bad_' . md5($badPerm) . '@role.test',
                    'phone' => '9877777771',
                    'password' => 'secret123',
                    'role' => 'front_desk',
                    'primary_branch_id' => $this->branch->id,
                    'permissions' => [$badPerm],
                ])
                ->assertStatus(422);
        }

        // Cannot assign gym_owner role on store or update
        $this->actingAs($this->owner)
            ->postJson('/api/staff', [
                'name' => 'Co Owner',
                'email' => 'coowner@role.test',
                'phone' => '9877777772',
                'password' => 'secret123',
                'role' => 'gym_owner',
                'primary_branch_id' => $this->branch->id,
            ])
            ->assertStatus(422);

        // Cannot assign branch belonging to another gym
        $otherGym = Gym::create([
            'name' => 'Other Gym',
            'slug' => 'other-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'subscription_expires_at' => now()->addYear(),
        ]);
        $otherBranch = Branch::create([
            'gym_id' => $otherGym->id,
            'name' => 'Other Branch',
            'code' => 'OTH-01',
            'is_primary' => true,
            'is_active' => true,
        ]);

        $this->actingAs($this->owner)
            ->postJson('/api/staff', [
                'name' => 'Cross Branch Staff',
                'email' => 'crossbranch@role.test',
                'phone' => '9877777773',
                'password' => 'secret123',
                'role' => 'front_desk',
                'primary_branch_id' => $otherBranch->id,
            ])
            ->assertStatus(422);

        // Manager (has staff.view, not staff.manage) cannot see salary/commission/permissions or member users
        $mgrIndex = $this->actingAs($this->branchManager)->getJson('/api/staff');
        $mgrIndex->assertStatus(200);
        $list = collect($mgrIndex->json());
        $this->assertFalse($list->contains('role', 'member'));
        $first = $list->first();
        $this->assertArrayNotHasKey('base_salary', $first);
        $this->assertArrayNotHasKey('commission_percent', $first);
        $this->assertArrayNotHasKey('permissions', $first);

        // Token revocation on password reset and deactivation
        $this->frontDesk->createToken('test-device');
        $this->assertGreaterThan(0, $this->frontDesk->tokens()->count());

        $this->actingAs($this->owner)
            ->putJson("/api/staff/{$this->frontDesk->id}", [
                'password' => 'newpass999',
            ])
            ->assertStatus(200);
        $this->assertEquals(0, $this->frontDesk->tokens()->count());

        $this->frontDesk->createToken('test-device-2');
        $this->actingAs($this->owner)
            ->putJson("/api/staff/{$this->frontDesk->id}", [
                'is_active' => false,
            ])
            ->assertStatus(200);
        $this->assertEquals(0, $this->frontDesk->tokens()->count());

        // Deleting staff revokes tokens
        $this->trainer->createToken('trainer-device');
        $this->assertGreaterThan(0, $this->trainer->tokens()->count());
        $this->actingAs($this->owner)
            ->deleteJson("/api/staff/{$this->trainer->id}")
            ->assertStatus(200);
        $this->assertEquals(0, $this->trainer->tokens()->count());
    }

    public function test_keep_working_workflows_for_all_roles(): void
    {
        // Create product with branch stock for POS checkout
        $product = CurrentGym::run($this->gym, function () {
            $prod = Product::create([
                'gym_id' => $this->gym->id,
                'name' => 'Protein Bar',
                'selling_price' => 100,
                'mrp' => 120,
                'cost_price' => 60,
                'tax_percent' => 0,
                'min_stock_alert' => 5,
                'is_active' => true,
            ]);

            DB::table('product_branch_stocks')->insert([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'product_id' => $prod->id,
                'quantity' => 20,
                'cost_price' => 60,
                'selling_price' => 100,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $prod;
        });

        // 1. Front desk: leads + plans + minimal staff (names only), renew, collect udhar, POS checkout
        $this->actingAs($this->frontDesk)->getJson('/api/leads')->assertStatus(200);
        $this->actingAs($this->frontDesk)->getJson('/api/membership-plans')->assertStatus(200);
        $staffRes = $this->actingAs($this->frontDesk)->getJson('/api/staff')->assertStatus(200);
        $staffKeys = array_keys($staffRes->json()[0]);
        $this->assertEqualsCanonicalizing(['id', 'name', 'role', 'primary_branch_id'], $staffKeys);

        $renewRes = $this->actingAs($this->frontDesk)->postJson('/api/memberships/renew', [
            'member_id' => $this->memberA->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 1000,
            'payment_method' => 'cash',
        ]);
        $renewRes->assertStatus(201);
        $invoice = Invoice::where('member_id', $this->memberA->id)->latest('id')->firstOrFail();

        $this->actingAs($this->frontDesk)->postJson("/api/pending-payments/{$invoice->id}/collect", [
            'amount' => 500,
            'payment_method' => 'upi',
        ])->assertStatus(201);

        $this->actingAs($this->frontDesk)->postJson('/api/pos/checkout', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'payment_method' => 'cash',
            'paid_amount' => 100,
        ])->assertStatus(201);

        // 2. Accountant: members + record payment
        $this->actingAs($this->accountant)->getJson('/api/members')->assertStatus(200);
        $this->actingAs($this->accountant)->postJson('/api/payments', [
            'member_id' => $this->memberA->id,
            'amount' => 200,
            'payment_method' => 'cash',
        ])->assertStatus(201);

        // 3. Trainer: check in member, save workout plan, assigned portal view (and unassigned -> 404)
        $this->actingAs($this->trainer)->postJson('/api/attendance/check-in', [
            'member_id' => $this->memberA->id,
        ])->assertStatus(201);

        // Phase 14: trainers only plan for members assigned to them.
        $this->actingAs($this->trainer)->postJson('/api/workout-plans', [
            'member_id' => $this->memberB->id,
            'title' => 'Not mine',
            'goal' => 'strength',
            'difficulty' => 'beginner',
            'days_per_week' => 3,
            'schedule' => ['Monday' => [['exercise_name' => 'Push Ups', 'sets' => 3, 'reps' => '12']]],
        ])->assertStatus(403);

        $this->memberA->update(['assigned_trainer_id' => $this->trainer->id]);
        $this->actingAs($this->trainer)->postJson('/api/workout-plans', [
            'member_id' => $this->memberA->id,
            'title' => 'Beginner Strength',
            'goal' => 'strength',
            'difficulty' => 'beginner',
            'days_per_week' => 3,
            'schedule' => [
                'Monday' => [['exercise_name' => 'Push Ups', 'sets' => 3, 'reps' => '12']],
            ],
        ])->assertStatus(201);

        $this->actingAs($this->trainer)
            ->getJson("/api/member-portal/profile?member_id={$this->memberA->id}")
            ->assertStatus(200);
        $this->actingAs($this->trainer)
            ->getJson("/api/member-portal/profile?member_id={$this->memberB->id}")
            ->assertStatus(404);
        $this->actingAs($this->frontDesk)
            ->getJson("/api/member-portal/profile?member_id={$this->memberA->id}")
            ->assertStatus(403)
            ->assertJsonPath('code', 'forbidden');

        // 4. Member: reads own portal even when spoofing ?member_id=B, and reads membership plans
        $portalRes = $this->actingAs($this->memberUserA)
            ->getJson("/api/member-portal/profile?member_id={$this->memberB->id}")
            ->assertStatus(200);
        $this->assertEquals($this->memberA->id, $portalRes->json('member.id'));
        $this->actingAs($this->memberUserA)
            ->getJson("/api/member-portal/bootstrap?member_id={$this->memberB->id}")
            ->assertStatus(200)
            ->assertJsonPath('profile.member_code', $this->memberA->member_code);
        $this->actingAs($this->memberUserA)->getJson('/api/membership-plans')->assertStatus(200);
        $this->actingAs($this->memberUserA)->postJson("/api/members/{$this->memberB->id}/app-access")->assertStatus(403);
        $this->actingAs($this->trainer)->postJson("/api/members/{$this->memberA->id}/app-access")->assertStatus(403);
        $this->actingAs($this->frontDesk)->postJson("/api/members/{$this->memberA->id}/app-access")->assertStatus(201);

        // 5. Expired gym owner reaches /billing
        $this->gym->update(['subscription_expires_at' => now()->subDays(5)]);
        $this->actingAs($this->owner)->getJson('/api/billing')->assertStatus(200);

        // 6. Staff can submit own leave request (applyLeave route binding)
        $this->gym->update(['subscription_expires_at' => now()->addYear()]);
        $this->actingAs($this->trainer)->postJson('/api/staff-leaves', [
            'leave_type' => 'casual',
            'start_date' => now()->addDays(2)->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'days_count' => 1,
            'reason' => 'Family work',
        ])->assertStatus(201);
    }

    public function test_staff_photo_is_saved_shown_in_staff_list_only_and_deactivate_keeps_the_record(): void
    {
        $photo = 'data:image/jpeg;base64,' . base64_encode('tiny');

        $this->actingAs($this->owner)
            ->putJson("/api/staff/{$this->trainer->id}", ['photo_data' => 'javascript:alert(1)'])
            ->assertStatus(422);

        $this->actingAs($this->owner)
            ->putJson("/api/staff/{$this->trainer->id}", ['photo_data' => $photo])
            ->assertOk();

        $list = $this->actingAs($this->owner)->getJson('/api/staff')->assertOk()->json();
        $row = collect($list)->firstWhere('id', $this->trainer->id);
        $this->assertSame($photo, $row['photo_data']);

        // Never leaks into the signed-in user's own payload
        $this->actingAs($this->trainer)->getJson('/api/me')->assertOk()->assertJsonMissingPath('user.photo_data')->assertJsonMissingPath('photo_data');

        $this->actingAs($this->owner)
            ->putJson("/api/staff/{$this->trainer->id}", ['is_active' => false])
            ->assertOk();
        $this->assertFalse((bool) $this->trainer->fresh()->is_active);
    }
}
