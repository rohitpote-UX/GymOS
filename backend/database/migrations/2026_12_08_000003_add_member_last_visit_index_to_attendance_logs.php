<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * "Last visit" per member (reminders run, member lists) asks for
     * MAX(check_in_at) WHERE member_id = ? AND user_id IS NULL. With only the
     * member_id index every visit of the member is read; with this index the answer
     * comes from the index alone (5,006 members / 100k visits: 503 ms -> 158 ms).
     */
    public function up(): void
    {
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->index(['member_id', 'user_id', 'check_in_at'], 'att_member_user_checkin_idx');
        });
    }

    public function down(): void
    {
        // On MySQL the member_id foreign key may now rely on this index (its own implicit
        // index gets replaced), so give it a plain member_id index back before dropping.
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            $hasPlain = collect(DB::select('SHOW INDEX FROM attendance_logs WHERE Seq_in_index = 1 AND Column_name = ?', ['member_id']))
                ->contains(fn ($i) => $i->Key_name !== 'att_member_user_checkin_idx');
            if (!$hasPlain) {
                Schema::table('attendance_logs', fn (Blueprint $table) => $table->index('member_id', 'attendance_logs_member_id_foreign'));
            }
        }

        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->dropIndex('att_member_user_checkin_idx');
        });
    }
};
