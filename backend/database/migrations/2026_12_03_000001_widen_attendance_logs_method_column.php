<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('attendance_logs')) {
            Schema::table('attendance_logs', function (Blueprint $table) {
                $table->string('method', 30)->default('front_desk')->change();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('attendance_logs')) {
            DB::table('attendance_logs')
                ->whereNotIn('method', ['front_desk', 'qr_scan', 'biometric', 'manual'])
                ->update(['method' => 'qr_scan']);

            Schema::table('attendance_logs', function (Blueprint $table) {
                $table->enum('method', ['front_desk', 'qr_scan', 'biometric', 'manual'])->default('front_desk')->change();
            });
        }
    }
};
