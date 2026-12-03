<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('number_sequences')) {
            Schema::create('number_sequences', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gym_id')->constrained('gyms')->cascadeOnDelete();
                $table->string('type', 20);
                $table->string('period', 10);
                $table->unsignedInteger('last_value')->default(0);
                $table->timestamps();

                $table->unique(['gym_id', 'type', 'period'], 'number_sequences_gym_type_period_unique');
            });
        }

        if (Schema::hasTable('members') && !Schema::hasColumn('members', 'client_uuid')) {
            Schema::table('members', function (Blueprint $table) {
                $table->uuid('client_uuid')->nullable()->after('member_code');
                $table->unique(['gym_id', 'client_uuid'], 'members_gym_client_uuid_unique');
            });
        }

        if (Schema::hasTable('member_memberships') && !Schema::hasColumn('member_memberships', 'client_uuid')) {
            Schema::table('member_memberships', function (Blueprint $table) {
                $table->uuid('client_uuid')->nullable()->after('member_id');
                $table->unique(['gym_id', 'client_uuid'], 'member_memberships_gym_client_uuid_unique');
            });
        }

        if (Schema::hasTable('invoices')) {
            $duplicateInvoices = DB::table('invoices')
                ->select('gym_id', 'invoice_number')
                ->whereNotNull('invoice_number')
                ->groupBy('gym_id', 'invoice_number')
                ->havingRaw('COUNT(*) > 1')
                ->get()
                ->count();

            if ($duplicateInvoices === 0) {
                Schema::table('invoices', function (Blueprint $table) {
                    $table->unique(['gym_id', 'invoice_number'], 'invoices_gym_invoice_number_unique');
                });
            } else {
                Log::warning("Skipped unique index invoices(gym_id, invoice_number): {$duplicateInvoices} duplicate group(s) exist.");
            }
        }

        if (Schema::hasTable('payments')) {
            $duplicateReceipts = DB::table('payments')
                ->select('gym_id', 'receipt_number')
                ->whereNotNull('receipt_number')
                ->groupBy('gym_id', 'receipt_number')
                ->havingRaw('COUNT(*) > 1')
                ->get()
                ->count();

            if ($duplicateReceipts === 0) {
                Schema::table('payments', function (Blueprint $table) {
                    $table->unique(['gym_id', 'receipt_number'], 'payments_gym_receipt_number_unique');
                });
            } else {
                Log::warning("Skipped unique index payments(gym_id, receipt_number): {$duplicateReceipts} duplicate group(s) exist.");
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('payments') && Schema::hasIndex('payments', 'payments_gym_receipt_number_unique')) {
            Schema::table('payments', function (Blueprint $table) {
                $table->dropUnique('payments_gym_receipt_number_unique');
            });
        }

        if (Schema::hasTable('invoices') && Schema::hasIndex('invoices', 'invoices_gym_invoice_number_unique')) {
            Schema::table('invoices', function (Blueprint $table) {
                $table->dropUnique('invoices_gym_invoice_number_unique');
            });
        }

        if (Schema::hasTable('member_memberships') && Schema::hasColumn('member_memberships', 'client_uuid')) {
            Schema::table('member_memberships', function (Blueprint $table) {
                $table->dropUnique('member_memberships_gym_client_uuid_unique');
                $table->dropColumn('client_uuid');
            });
        }

        if (Schema::hasTable('members') && Schema::hasColumn('members', 'client_uuid')) {
            Schema::table('members', function (Blueprint $table) {
                $table->dropUnique('members_gym_client_uuid_unique');
                $table->dropColumn('client_uuid');
            });
        }

        Schema::dropIfExists('number_sequences');
    }
};
