<?php

namespace App\Services;

use App\Models\DietTemplate;
use App\Models\Exercise;
use App\Models\Food;
use App\Models\WorkoutTemplate;
use App\Support\MealFormat;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Loads database/data/fitness_library.php into the system (gym_id = null) library.
 * Safe to run any number of times: rows are matched by name or slug and only
 * is_system rows are created or changed. Gym-owned rows are never touched.
 */
class FitnessLibrarySync
{
    public const PREF_LABELS = ['vegetarian' => 'Veg', 'eggetarian' => 'Egg', 'non_vegetarian' => 'Non-veg', 'jain' => 'Jain'];
    public const GOAL_LABELS = ['fat_loss' => 'Fat loss', 'balanced' => 'Balanced', 'muscle_gain' => 'Muscle gain'];
    private const WEEKDAYS = [1 => 'Monday', 2 => 'Tuesday', 3 => 'Wednesday', 4 => 'Thursday', 5 => 'Friday', 6 => 'Saturday', 7 => 'Sunday'];

    private array $data;

    public function __construct(?array $data = null)
    {
        $this->data = $data ?? require database_path('data/fitness_library.php');
    }

    /** @return array<string,int> counts of rows created/updated per kind */
    public function run(): array
    {
        return DB::transaction(function () {
            $counts = ['exercises' => 0, 'foods' => 0, 'workout_templates' => 0, 'diet_templates' => 0];
            $counts['exercises'] = $this->syncExercises();
            $counts['foods'] = $this->syncFoods();
            $counts['workout_templates'] = $this->syncWorkoutTemplates();
            $counts['diet_templates'] = $this->syncDietTemplates();

            return $counts;
        });
    }

    private function syncExercises(): int
    {
        $n = 0;
        foreach ($this->data['exercises'] as $row) {
            $ex = Exercise::withoutGlobalScopes()->whereNull('gym_id')->where('is_system', true)->where('name', $row['name'])->first()
                ?? new Exercise(['name' => $row['name']]);
            $ex->fill($row + ['is_system' => true, 'is_active' => true]);
            $ex->gym_id = null;
            if ($ex->isDirty()) {
                $ex->save();
                $n++;
            }
        }

        return $n;
    }

    private function syncFoods(): int
    {
        $n = 0;
        foreach ($this->data['foods'] as $row) {
            $food = $this->systemFood($row['name']) ?? new Food(['name' => $row['name']]);
            $food->fill($row + ['is_system' => true, 'is_active' => true]);
            $food->gym_id = null;
            if ($food->isDirty()) {
                $food->save();
                $n++;
            }
        }

        foreach ($this->data['food_updates'] as $name => $upd) {
            $food = $this->systemFood($name);
            if (!$food) {
                continue;
            }
            $tags = array_values(array_unique(array_merge((array) $food->dietary_tags, $upd['add_tags'] ?? [])));
            if (empty($food->household_unit)) {
                $food->household_unit = $upd['household_unit'] ?? null;
            }
            $food->dietary_tags = $tags;
            if ($food->isDirty()) {
                $food->save();
                $n++;
            }
        }

        return $n;
    }

    private function syncWorkoutTemplates(): int
    {
        $blocks = $this->data['workout_blocks'];
        $n = 0;
        foreach ($this->data['workout_templates'] as $tpl) {
            $schedule = [];
            foreach (self::WEEKDAYS as $num => $dayName) {
                $blockKey = $tpl['days'][$num] ?? null;
                if ($blockKey === null) {
                    $schedule[] = ['day_name' => "{$dayName} — Rest", 'is_rest_day' => true, 'exercises' => []];
                    continue;
                }
                if (!isset($blocks[$blockKey])) {
                    throw new RuntimeException("Unknown workout block {$blockKey}");
                }
                [$label, $exercises] = $blocks[$blockKey];
                $schedule[] = ['day_name' => "{$dayName} — {$label}", 'is_rest_day' => false, 'exercises' => $exercises];
            }

            $model = WorkoutTemplate::withoutGlobalScopes()->where('slug', $tpl['slug'])->first();
            if ($model && !$model->is_system) {
                continue;
            }
            $model ??= new WorkoutTemplate(['slug' => $tpl['slug']]);
            $model->fill([
                'title' => $tpl['title'],
                'goal' => $tpl['goal'],
                'difficulty' => $tpl['difficulty'],
                'days_per_week' => count($tpl['days']),
                'split_type' => $tpl['split_type'],
                'description' => $tpl['description'],
                'schedule' => $schedule,
                'is_system' => true,
                'is_active' => true,
            ]);
            $model->gym_id = null;
            if ($model->isDirty()) {
                $model->save();
                $n++;
            }
        }

        return $n;
    }

    private function syncDietTemplates(): int
    {
        $foods = Food::withoutGlobalScopes()->whereNull('gym_id')->where('is_system', true)->get()->keyBy('name');
        $slots = $this->data['diet_slots'];
        $n = 0;

        foreach ($this->data['diet_menus'] as $pref => $budgets) {
            foreach ($budgets as $budgetKey => $menu) {
                foreach (array_keys(self::GOAL_LABELS) as $goal) {
                    $meals = [];
                    foreach ($this->applyGoal($menu, $goal) as $slot => $items) {
                        [$time, $title] = $slots[$slot];
                        $meals[] = [
                            'slot' => $slot,
                            'slot_title' => $title,
                            'time' => $time,
                            'items' => array_map(fn ($it) => $this->foodItem($foods, $it[0], (float) $it[1]), $items),
                        ];
                    }
                    $meals = MealFormat::normalize($meals);
                    $totals = MealFormat::totals($meals);
                    $budget = $budgetKey === 'budget';
                    $slug = "sys-diet-{$pref}-{$goal}-{$budgetKey}";

                    $model = DietTemplate::withoutGlobalScopes()->where('slug', $slug)->first();
                    if ($model && !$model->is_system) {
                        continue;
                    }
                    $model ??= new DietTemplate(['slug' => $slug]);
                    $model->fill([
                        'title' => self::PREF_LABELS[$pref] . ' · ' . self::GOAL_LABELS[$goal] . ($budget ? ' · Budget' : '') . " (~{$totals['calories']} kcal)",
                        'goal' => $goal,
                        'dietary_preference' => $pref,
                        'is_budget' => $budget,
                        'target_calories' => $totals['calories'],
                        'target_protein_g' => $totals['protein_g'],
                        'target_carbs_g' => $totals['carbs_g'],
                        'target_fat_g' => $totals['fat_g'],
                        'meals' => $meals,
                        'is_system' => true,
                        'is_active' => true,
                    ]);
                    $model->gym_id = null;
                    if ($model->isDirty()) {
                        $model->save();
                        $n++;
                    }
                }
            }
        }

        return $n;
    }

    /** Balanced menu → fat loss (no rice, one less roti at dinner, smaller khichdi) or muscle gain (+1 roti/bhakri, more rice, milk, peanuts). */
    private function applyGoal(array $menu, string $goal): array
    {
        if ($goal === 'balanced') {
            return $menu;
        }

        $out = [];
        foreach ($menu as $slot => $items) {
            $new = [];
            foreach ($items as [$name, $qty]) {
                $isRice = str_contains($name, 'Rice');
                $isFlatbread = str_contains($name, 'Roti') || str_contains($name, 'Bhakri');
                if ($goal === 'fat_loss') {
                    if ($isRice) {
                        continue;
                    }
                    if (str_contains($name, 'Khichdi')) {
                        $qty = round($qty * 0.8 / 10) * 10;
                    }
                    if ($isFlatbread && $slot === 'dinner' && $qty > 1) {
                        $qty -= 1;
                    }
                } else {
                    if ($isRice) {
                        $qty = round($qty * 1.5 / 10) * 10;
                    }
                    if ($isFlatbread && in_array($slot, ['lunch', 'dinner'], true)) {
                        $qty += 1;
                    }
                }
                $new[] = [$name, $qty];
            }
            if ($goal === 'muscle_gain' && $slot === 'evening') {
                $new[] = ['Low-Fat Cow Milk', 250];
            }
            if ($goal === 'muscle_gain' && $slot === 'mid_morning') {
                $new[] = ['Roasted Peanuts', 20];
            }
            $out[$slot] = $new;
        }

        return $out;
    }

    private function foodItem($foods, string $name, float $amount): array
    {
        $food = $foods->get($name);
        if (!$food) {
            throw new RuntimeException("Diet template uses unknown food: {$name}");
        }

        return self::itemFromFood($food, $amount);
    }

    /** A diet item for `$amount` (in the food's serving unit) with macros scaled from the food row. */
    public static function itemFromFood(Food $food, float $amount): array
    {
        $ratio = $amount / max(0.01, (float) $food->serving_size);

        return [
            'food_id' => $food->id,
            'name' => $food->name,
            'name_hi' => $food->name_hi,
            'name_mr' => $food->name_mr,
            'amount' => $amount,
            'unit' => $food->serving_unit,
            'quantity' => MealFormat::label($amount, $food->serving_unit, $food->household_unit, (float) $food->serving_size),
            'calories' => (int) round($food->calories * $ratio),
            'protein' => round($food->protein_g * $ratio, 1),
            'carbs' => round($food->carbs_g * $ratio, 1),
            'fat' => round($food->fat_g * $ratio, 1),
        ];
    }

    private function systemFood(string $name): ?Food
    {
        return Food::withoutGlobalScopes()->whereNull('gym_id')->where('is_system', true)->where('name', $name)->first();
    }
}
