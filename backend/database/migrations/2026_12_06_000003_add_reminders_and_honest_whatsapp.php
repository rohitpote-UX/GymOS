<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('members', 'do_not_message')) {
            Schema::table('members', function (Blueprint $table) {
                $table->boolean('do_not_message')->default(false)->after('app_consent_at');
            });
        }

        if (!Schema::hasTable('reminder_rules')) {
            Schema::create('reminder_rules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gym_id')->constrained('gyms')->cascadeOnDelete();
                $table->string('rule_key', 40);
                $table->boolean('enabled')->default(true);
                $table->json('days')->nullable();
                $table->string('quiet_start', 5)->default('09:00');
                $table->string('quiet_end', 5)->default('20:00');
                $table->unsignedBigInteger('updated_by_user_id')->nullable();
                $table->timestamps();

                $table->unique(['gym_id', 'rule_key']);
            });
        }

        if (!Schema::hasTable('reminder_sends')) {
            Schema::create('reminder_sends', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gym_id')->constrained('gyms')->cascadeOnDelete();
                $table->unsignedBigInteger('branch_id')->nullable();
                $table->unsignedBigInteger('member_id')->nullable();
                $table->unsignedBigInteger('lead_id')->nullable();
                $table->unsignedBigInteger('invoice_id')->nullable();
                $table->string('rule_key', 40);
                $table->string('phone', 30);
                $table->string('language', 5)->default('en');
                $table->text('message');
                $table->string('channel', 16)->default('wa_link'); // wa_link | api
                $table->string('status', 20)->default('opened'); // opened|confirmed|skipped|wrong_number|later|queued|sent|delivered|read|failed|simulated
                $table->unsignedBigInteger('action_item_id')->nullable();
                $table->unsignedBigInteger('whatsapp_log_id')->nullable();
                $table->decimal('amount_due', 10, 2)->nullable();
                $table->unsignedBigInteger('sent_by_user_id')->nullable();
                $table->timestamp('opened_at')->nullable();
                $table->timestamp('confirmed_at')->nullable();
                $table->timestamps();

                $table->index(['gym_id', 'member_id', 'created_at']);
                $table->index(['gym_id', 'status', 'created_at']);
            });
        }

        // Convert historical simulated logs so counts remain honest
        if (Schema::hasTable('whatsapp_logs')) {
            DB::table('whatsapp_logs')
                ->where('provider_message_id', 'like', 'WA-SIM-%')
                ->update([
                    'status' => 'simulated',
                    'delivered_at' => null,
                ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('reminder_sends');
        Schema::dropIfExists('reminder_rules');

        if (Schema::hasColumn('members', 'do_not_message')) {
            Schema::table('members', function (Blueprint $table) {
                $table->dropColumn('do_not_message');
            });
        }
    }
};
