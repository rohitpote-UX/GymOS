<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

/**
 * Creates the platform super admin on a fresh production server.
 * The password is always typed at the prompt (never an option), so it does not end up
 * in shell history or process lists.
 */
class CreateSuperAdminCommand extends Command
{
    protected $signature = 'app:create-super-admin
        {--name= : Full name}
        {--email= : Login email}
        {--phone= : Mobile number (optional)}';

    protected $description = 'Create a super admin account (asks for the password)';

    public function handle(): int
    {
        $name = $this->option('name') ?: $this->ask('Full name');
        $email = strtolower(trim((string) ($this->option('email') ?: $this->ask('Login email'))));
        $phone = $this->option('phone') ?: $this->ask('Mobile number (optional)', '');

        $details = Validator::make(
            ['name' => $name, 'email' => $email, 'phone' => $phone ?: null],
            [
                'name' => ['required', 'string', 'max:120'],
                'email' => ['required', 'email', 'max:150', 'unique:users,email'],
                'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            ],
        );
        if ($details->fails()) {
            foreach ($details->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $password = (string) $this->secret('Password (at least 12 characters)');
        $again = (string) $this->secret('Type the password again');

        if ($password !== $again) {
            $this->error('The two passwords do not match.');

            return self::FAILURE;
        }
        if (mb_strlen($password) < 12) {
            $this->error('Use at least 12 characters.');

            return self::FAILURE;
        }

        $user = User::create([
            'gym_id' => null,
            'name' => $name,
            'email' => $email,
            'phone' => $phone ?: null,
            'password' => Hash::make($password),
            'role' => User::ROLE_SUPER_ADMIN,
            'is_active' => true,
        ]);

        $this->info("Super admin created: {$user->email} (id {$user->id}).");

        return self::SUCCESS;
    }
}
