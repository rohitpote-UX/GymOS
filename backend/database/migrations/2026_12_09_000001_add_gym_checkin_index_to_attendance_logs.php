<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Gym-wide visits since a date, members only (peak hours on the attendance report,
     * "came in the last 10 days" on the action center). The existing indexes start with
     * branch_id or person_type after gym_id, so neither reads just the date range.
     * 5,006 members / 100k visits: peak hours 140 -> 60 ms, action center scan 98 -> 70 ms.
     */
    public function up(): void
    {
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->index(['gym_id', 'check_in_at', 'person_type'], 'att_gym_checkin_type_idx');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->dropIndex('att_gym_checkin_type_idx');
        });
    }
};
