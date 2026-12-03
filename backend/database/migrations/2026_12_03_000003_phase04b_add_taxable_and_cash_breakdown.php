<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('invoices', 'taxable_amount')) {
            Schema::table('invoices', function (Blueprint $table) {
                $table->decimal('taxable_amount', 10, 2)->nullable()->after('discount_approved_by_user_id');
            });
        }

        if (!Schema::hasColumn('daily_cash_closings', 'breakdown')) {
            Schema::table('daily_cash_closings', function (Blueprint $table) {
                $table->json('breakdown')->nullable()->after('total_bank_transfer_collected');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('daily_cash_closings', 'breakdown')) {
            Schema::table('daily_cash_closings', function (Blueprint $table) {
                $table->dropColumn('breakdown');
            });
        }

        if (Schema::hasColumn('invoices', 'taxable_amount')) {
            Schema::table('invoices', function (Blueprint $table) {
                $table->dropColumn('taxable_amount');
            });
        }
    }
};
