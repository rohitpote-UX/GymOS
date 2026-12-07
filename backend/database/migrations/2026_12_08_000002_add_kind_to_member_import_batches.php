<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** register = a real import; sample = practice members for a new gym (removable any time). */
    public function up(): void
    {
        if (Schema::hasTable('member_import_batches') && !Schema::hasColumn('member_import_batches', 'kind')) {
            Schema::table('member_import_batches', function (Blueprint $table) {
                $table->string('kind', 20)->default('register')->after('user_id');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('member_import_batches', 'kind')) {
            Schema::table('member_import_batches', function (Blueprint $table) {
                $table->dropColumn('kind');
            });
        }
    }
};
