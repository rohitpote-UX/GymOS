<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProductionGuardsTest extends TestCase
{
    use RefreshDatabase;

    public function test_create_super_admin_asks_for_the_password_twice(): void
    {
        $this->artisan('app:create-super-admin', ['--name' => 'Platform Owner', '--email' => 'Owner@Example.in'])
            ->expectsQuestion('Mobile number (optional)', '')
            ->expectsQuestion('Password (at least 12 characters)', 'long-enough-pass-1')
            ->expectsQuestion('Type the password again', 'long-enough-pass-1')
            ->assertSuccessful();

        $user = User::where('email', 'owner@example.in')->firstOrFail();
        $this->assertSame(User::ROLE_SUPER_ADMIN, $user->role);
        $this->assertNull($user->gym_id);
        $this->assertTrue(Hash::check('long-enough-pass-1', $user->password));
    }

    public function test_create_super_admin_refuses_weak_mismatched_or_duplicate(): void
    {
        $this->artisan('app:create-super-admin', ['--name' => 'A', '--email' => 'a@example.in', '--phone' => '9000000001'])
            ->expectsQuestion('Password (at least 12 characters)', 'short')
            ->expectsQuestion('Type the password again', 'short')
            ->assertFailed();

        $this->artisan('app:create-super-admin', ['--name' => 'A', '--email' => 'a@example.in', '--phone' => '9000000001'])
            ->expectsQuestion('Password (at least 12 characters)', 'long-enough-pass-1')
            ->expectsQuestion('Type the password again', 'long-enough-pass-2')
            ->assertFailed();

        $this->assertSame(0, User::count());

        User::factory()->create(['email' => 'taken@example.in']);
        $this->artisan('app:create-super-admin', ['--name' => 'B', '--email' => 'taken@example.in', '--phone' => '9000000002'])
            ->assertFailed();
        $this->assertSame(1, User::count());
    }

    public function test_demo_seeder_refuses_in_production(): void
    {
        $this->app->detectEnvironment(fn () => 'production');

        try {
            $this->app->make(DatabaseSeeder::class)->run();
            $this->fail('Seeder ran in production.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('Refusing to seed demo data', $e->getMessage());
        } finally {
            $this->app->detectEnvironment(fn () => 'testing');
        }

        $this->assertSame(0, User::count());
    }

    public function test_debug_is_forced_off_in_production(): void
    {
        $saved = [getenv('APP_ENV'), getenv('APP_DEBUG'), $_ENV['APP_ENV'] ?? null, $_ENV['APP_DEBUG'] ?? null, $_SERVER['APP_ENV'] ?? null, $_SERVER['APP_DEBUG'] ?? null];
        $set = function (string $key, ?string $value) {
            $value === null ? putenv($key) : putenv("{$key}={$value}");
            if ($value === null) {
                unset($_ENV[$key], $_SERVER[$key]);
            } else {
                $_ENV[$key] = $_SERVER[$key] = $value;
            }
        };

        try {
            $set('APP_ENV', 'production');
            $set('APP_DEBUG', 'true');
            $this->assertFalse((require base_path('config/app.php'))['debug']);

            $set('APP_ENV', 'local');
            $this->assertTrue((require base_path('config/app.php'))['debug']);
        } finally {
            $set('APP_ENV', $saved[2] ?? ($saved[0] === false ? null : $saved[0]));
            $set('APP_DEBUG', $saved[3] ?? ($saved[1] === false ? null : $saved[1]));
        }
    }

    public function test_proxies_are_not_trusted_unless_configured(): void
    {
        config(['trustedproxy.proxies' => null]);
        $request = \Illuminate\Http\Request::create('/api/up', 'GET', [], [], [], ['REMOTE_ADDR' => '203.0.113.9', 'HTTP_X_FORWARDED_FOR' => '1.2.3.4']);
        (new \Illuminate\Http\Middleware\TrustProxies())->handle($request, fn () => response('ok'));
        $this->assertSame('203.0.113.9', $request->ip());

        config(['trustedproxy.proxies' => '203.0.113.0/24']);
        $request = \Illuminate\Http\Request::create('/api/up', 'GET', [], [], [], ['REMOTE_ADDR' => '203.0.113.9', 'HTTP_X_FORWARDED_FOR' => '1.2.3.4']);
        (new \Illuminate\Http\Middleware\TrustProxies())->handle($request, fn () => response('ok'));
        $this->assertSame('1.2.3.4', $request->ip());
    }
}
