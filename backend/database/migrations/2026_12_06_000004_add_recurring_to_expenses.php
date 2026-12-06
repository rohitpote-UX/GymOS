<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('expenses', function (Blueprint $table) {
            if (!Schema::hasColumn('expenses', 'repeat_monthly')) {
                $table->boolean('repeat_monthly')->default(false)->after('recorded_by_user_id');
            }
            if (!Schema::hasColumn('expenses', 'repeat_of_id')) {
                $table->unsignedBigInteger('repeat_of_id')->nullable()->after('repeat_monthly');
            }
            if (!Schema::hasColumn('expenses', 'is_draft')) {
                $table->boolean('is_draft')->default(false)->after('repeat_of_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('expenses', function (Blueprint $table) {
            $drops = [];
            foreach (['is_draft', 'repeat_of_id', 'repeat_monthly'] as $col) {
                if (Schema::hasColumn('expenses', $col)) {
                    $drops[] = $col;
                }
            }
            if (!empty($drops)) {
                $table->dropColumn($drops);
            }
        });
    }
};
