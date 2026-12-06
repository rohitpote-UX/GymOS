<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Staff attendance: a staff punch row uses person_type = 'staff' and user_id (member_id stays null).
     */
    public function up(): void
    {
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('member_id')->constrained('users')->nullOnDelete();
            $table->index(['gym_id', 'person_type', 'check_in_at'], 'attendance_person_type_idx');
        });

        // Kiosk exit PIN (bcrypt hash, never sent to the browser)
        Schema::table('gyms', function (Blueprint $table) {
            $table->string('kiosk_pin_hash')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('gyms', function (Blueprint $table) {
            $table->dropColumn('kiosk_pin_hash');
        });
        Schema::table('attendance_logs', function (Blueprint $table) {
            $table->dropIndex('attendance_person_type_idx');
            $table->dropConstrainedForeignId('user_id');
        });
    }
};
