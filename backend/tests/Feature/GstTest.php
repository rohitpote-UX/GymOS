<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MembershipPlan;
use App\Models\User;
use App\Services\GstCalculator;
use App\Support\CurrentGym;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GstTest extends TestCase
{
    use RefreshDatabase;

    protected Gym $gym;
    protected Branch $branch;
    protected User $owner;
    protected MembershipPlan $plan;
    protected Member $member;

    protected function setUp(): void
    {
        parent::setUp();

        $this->gym = Gym::create([
            'name' => 'GST Test Gym',
            'slug' => 'gst-test-gym',
            'currency' => 'INR',
            'status' => Gym::STATUS_ACTIVE,
            'modules' => ['attendance', 'finance'],
            'settings' => [
                'invoice_prefix' => 'INV-',
                'gst_enabled' => false,
                'gst_inclusive' => true,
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
                'name' => 'GST Owner',
                'email' => 'owner@gst.test',
                'phone' => '9800001111',
                'password' => bcrypt('password123'),
                'role' => 'gym_owner',
                'is_active' => true,
            ]);

            $this->plan = MembershipPlan::create([
                'gym_id' => $this->gym->id,
                'branch_id' => $this->branch->id,
                'name' => 'Quarterly Plan',
                'price' => 6000.00,
                'duration_days' => 90,
                'category' => 'quarterly',
                'is_active' => true,
            ]);

            $this->member = Member::create([
                'gym_id' => $this->gym->id,
                'primary_branch_id' => $this->branch->id,
                'member_code' => 'MEM-GST-1',
                'first_name' => 'Amit',
                'last_name' => 'Deshmukh',
                'phone' => '9876511111',
                'status' => 'active',
                'joined_date' => now()->toDateString(),
            ]);
        });
    }

    public function test_01_gst_calculator_inclusive_and_exclusive_math_with_rounding(): void
    {
        // Exclusive: 1000 + 18% GST = 1180 (90 CGST + 90 SGST)
        $excl = GstCalculator::split(1000.0, 18.0, false);
        $this->assertSame(1000.0, $excl['taxable']);
        $this->assertSame(90.0, $excl['cgst']);
        $this->assertSame(90.0, $excl['sgst']);
        $this->assertSame(1180.0, $excl['total']);

        // Inclusive: 6000 including 18% GST -> 5084.75 taxable + 915.25 tax (457.63 + 457.62)
        $incl = GstCalculator::split(6000.0, 18.0, true);
        $this->assertSame(5084.75, $incl['taxable']);
        $this->assertSame(457.63, $incl['cgst']);
        $this->assertSame(457.62, $incl['sgst']);
        $this->assertSame(6000.0, $incl['total']);
        $this->assertEqualsWithDelta($incl['total'], $incl['taxable'] + $incl['cgst'] + $incl['sgst'], 0.005);

        // Zero rate leaves total unchanged
        $zero = GstCalculator::split(2500.0, 0.0, true);
        $this->assertSame(2500.0, $zero['taxable']);
        $this->assertSame(0.0, $zero['cgst']);
        $this->assertSame(0.0, $zero['sgst']);
        $this->assertSame(2500.0, $zero['total']);
    }

    public function test_02_newly_registered_gym_defaults_gst_off_with_no_tax_added(): void
    {
        $regRes = $this->postJson('/api/register', [
            'gym_name' => 'Fresh Akhada',
            'owner_name' => 'Ganesh Patil',
            'email' => 'ganesh@akhada.test',
            'phone' => '9811112222',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
            'branch_name' => 'Main',
            'city' => 'Pune',
        ]);

        $regRes->assertStatus(201);
        $newGym = Gym::withoutGlobalScopes()->where('email', 'ganesh@akhada.test')->firstOrFail();
        $this->assertFalse((bool) ($newGym->settings['gst_enabled'] ?? false));
        $this->assertArrayNotHasKey('tax_rate', $newGym->settings ?? []);

        // Selling on a gym with GST off adds 0 tax
        $saleRes = $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 6000.00,
            'payment_method' => 'upi',
        ]);
        $saleRes->assertSuccessful();

        $inv = Invoice::where('member_id', $this->member->id)->firstOrFail();
        $this->assertEquals(6000.00, (float) $inv->taxable_amount);
        $this->assertEquals(0.00, (float) $inv->tax_rate);
        $this->assertEquals(0.00, (float) $inv->tax_amount);
        $this->assertEquals(6000.00, (float) $inv->total_amount);
    }

    public function test_03_settings_validates_gstin_and_persists_gst_options(): void
    {
        $badRes = $this->actingAs($this->owner)->putJson('/api/settings', [
            'settings' => [
                'gst_enabled' => true,
                'gstin' => 'NOT-A-GSTIN',
                'gst_rate' => 18,
            ],
        ]);
        $badRes->assertStatus(422)->assertJsonValidationErrors(['settings.gstin']);

        $okRes = $this->actingAs($this->owner)->putJson('/api/settings', [
            'settings' => [
                'gst_enabled' => true,
                'gstin' => '27abcde1234f1z5',
                'gst_rate' => 18,
                'gst_inclusive' => true,
                'sac_code' => '999723',
            ],
        ]);
        $okRes->assertStatus(200);

        $freshGym = $this->gym->fresh();
        $this->assertTrue((bool) $freshGym->settings['gst_enabled']);
        $this->assertSame('27ABCDE1234F1Z5', $freshGym->settings['gstin']);
        $this->assertEquals(18, $freshGym->settings['gst_rate']);
        $this->assertTrue((bool) $freshGym->settings['gst_inclusive']);
        $this->assertSame('999723', $freshGym->settings['sac_code']);
    }

    public function test_04_sale_applies_inclusive_or_exclusive_gst_when_enabled(): void
    {
        // Inclusive: member still pays ₹6,000; tax & taxable split internally
        $this->gym->update([
            'settings' => [
                'gst_enabled' => true,
                'gstin' => '27ABCDE1234F1Z5',
                'gst_rate' => 18,
                'gst_inclusive' => true,
            ],
        ]);

        $inclRes = $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 6000.00,
            'payment_method' => 'cash',
        ]);
        $inclRes->assertSuccessful();

        $inclInvoice = Invoice::where('member_id', $this->member->id)->latest('id')->firstOrFail();
        $this->assertEquals(5084.75, (float) $inclInvoice->taxable_amount);
        $this->assertEquals(18.00, (float) $inclInvoice->tax_rate);
        $this->assertEquals(915.25, (float) $inclInvoice->tax_amount);
        $this->assertEquals(6000.00, (float) $inclInvoice->total_amount);
        $this->assertEquals(0.00, (float) $inclInvoice->balance_due);

        // Exclusive: member pays 6000 + 18% (1080) = 7080
        $this->gym->update([
            'settings' => [
                'gst_enabled' => true,
                'gstin' => '27ABCDE1234F1Z5',
                'gst_rate' => 18,
                'gst_inclusive' => false,
            ],
        ]);

        $exclRes = $this->actingAs($this->owner)->postJson('/api/memberships/renew', [
            'member_id' => $this->member->id,
            'membership_plan_id' => $this->plan->id,
            'paid_amount' => 7080.00,
            'payment_method' => 'upi',
            'force' => true,
        ]);
        $exclRes->assertSuccessful();

        $exclInvoice = Invoice::where('member_id', $this->member->id)->latest('id')->firstOrFail();
        $this->assertEquals(6000.00, (float) $exclInvoice->taxable_amount);
        $this->assertEquals(18.00, (float) $exclInvoice->tax_rate);
        $this->assertEquals(1080.00, (float) $exclInvoice->tax_amount);
        $this->assertEquals(7080.00, (float) $exclInvoice->total_amount);
        $this->assertEquals(0.00, (float) $exclInvoice->balance_due);
    }
}
