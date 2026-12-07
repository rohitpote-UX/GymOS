<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Register import: one row per import run, so the whole run can be undone within 24 h. */
    public function up(): void
    {
        if (!Schema::hasTable('member_import_batches')) {
            Schema::create('member_import_batches', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gym_id')->constrained('gyms')->cascadeOnDelete();
                $table->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->unsignedInteger('rows_total')->default(0);
                $table->unsignedInteger('created_count')->default(0);
                $table->unsignedInteger('skipped_count')->default(0);
                $table->string('status', 20)->default('done'); // done | undone
                $table->timestamp('undone_at')->nullable();
                $table->timestamps();
                $table->index(['gym_id', 'created_at']);
            });
        }

        if (!Schema::hasColumn('members', 'import_batch_id')) {
            Schema::table('members', function (Blueprint $table) {
                $table->unsignedBigInteger('import_batch_id')->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('members', 'import_batch_id')) {
            Schema::table('members', function (Blueprint $table) {
                $table->dropIndex(['import_batch_id']);
                $table->dropColumn('import_batch_id');
            });
        }
        Schema::dropIfExists('member_import_batches');
    }
};
