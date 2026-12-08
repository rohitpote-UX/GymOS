<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'member_id')) {
                $table->foreignId('member_id')
                    ->nullable()
                    ->after('primary_branch_id')
                    ->constrained('members')
                    ->nullOnDelete();
                $table->index('member_id', 'users_member_id_idx');
            }
            if (!Schema::hasColumn('users', 'pin_hash')) {
                $table->string('pin_hash')->nullable()->after('password');
            }
            if (!Schema::hasColumn('users', 'must_set_pin')) {
                $table->boolean('must_set_pin')->default(false)->after('pin_hash');
            }
        });

        Schema::table('members', function (Blueprint $table) {
            if (!Schema::hasColumn('members', 'app_consent_at')) {
                $table->timestamp('app_consent_at')->nullable()->after('notes');
            }
        });

        Schema::create('member_access_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('gym_id')->constrained('gyms')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['member_id', 'used_at'], 'member_access_links_member_used_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('member_access_links');

        Schema::table('members', function (Blueprint $table) {
            if (Schema::hasColumn('members', 'app_consent_at')) {
                $table->dropColumn('app_consent_at');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'member_id')) {
                // MySQL needs the foreign key gone before its index.
                $table->dropForeign(['member_id']);
                $table->dropIndex('users_member_id_idx');
                $table->dropColumn('member_id');
            }
            foreach (['pin_hash', 'must_set_pin'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
