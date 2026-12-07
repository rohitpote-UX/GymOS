<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('foods')) {
            Schema::table('foods', function (Blueprint $table) {
                if (!Schema::hasColumn('foods', 'name_mr')) {
                    $table->string('name_mr', 150)->nullable()->after('name');
                }
                if (!Schema::hasColumn('foods', 'name_hi')) {
                    $table->string('name_hi', 150)->nullable()->after('name_mr');
                }
                if (!Schema::hasColumn('foods', 'household_unit')) {
                    $table->string('household_unit', 80)->nullable()->after('serving_unit');
                }
            });
        }

        if (Schema::hasTable('workout_templates')) {
            Schema::table('workout_templates', function (Blueprint $table) {
                if (!Schema::hasColumn('workout_templates', 'slug')) {
                    $table->string('slug', 100)->nullable()->unique()->after('gym_id');
                }
            });
        }

        if (Schema::hasTable('diet_templates')) {
            Schema::table('diet_templates', function (Blueprint $table) {
                if (!Schema::hasColumn('diet_templates', 'slug')) {
                    $table->string('slug', 100)->nullable()->unique()->after('gym_id');
                }
                if (!Schema::hasColumn('diet_templates', 'is_budget')) {
                    $table->boolean('is_budget')->default(false)->after('dietary_preference');
                }
            });
        }

        if (!Schema::hasTable('exercise_favourites')) {
            Schema::create('exercise_favourites', function (Blueprint $table) {
                $table->id();
                $table->foreignId('gym_id')->nullable()->constrained('gyms')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('exercise_id')->constrained('exercises')->cascadeOnDelete();
                $table->timestamps();

                $table->unique(['user_id', 'exercise_id'], 'exercise_fav_user_ex_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('exercise_favourites');

        if (Schema::hasTable('diet_templates')) {
            Schema::table('diet_templates', function (Blueprint $table) {
                if (Schema::hasColumn('diet_templates', 'is_budget')) {
                    $table->dropColumn('is_budget');
                }
                if (Schema::hasColumn('diet_templates', 'slug')) {
                    $table->dropUnique(['slug']);
                    $table->dropColumn('slug');
                }
            });
        }

        if (Schema::hasTable('workout_templates')) {
            Schema::table('workout_templates', function (Blueprint $table) {
                if (Schema::hasColumn('workout_templates', 'slug')) {
                    $table->dropUnique(['slug']);
                    $table->dropColumn('slug');
                }
            });
        }

        if (Schema::hasTable('foods') && Schema::hasColumn('foods', 'household_unit')) {
            Schema::table('foods', function (Blueprint $table) {
                $table->dropColumn('household_unit');
            });
        }
    }
};
