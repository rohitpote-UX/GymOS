<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Small staff photo stored inline (like product photos); hidden from normal user payloads. */
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'photo_data')) {
            Schema::table('users', function (Blueprint $table) {
                $table->longText('photo_data')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'photo_data')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('photo_data');
            });
        }
    }
};
