<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\DietTemplate;
use App\Models\Food;
use App\Models\MemberDietPlan;
use App\Models\WorkoutTemplate;
use App\Services\FitnessLibrarySync;
use App\Support\FitnessMatcher;
use App\Support\MealFormat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Trainer fast-plan helpers: suggest a ready plan, find similar foods, swap a food. */
class FitnessToolsController extends Controller
{
    private const FOOD_GROUPS = [
        'grains' => 'carbs',
        'lentils_dal' => 'protein', 'poultry_meat' => 'protein', 'dairy' => 'protein', 'supplements' => 'protein',
        'vegetables' => 'veg',
        'fruits' => 'snack', 'nuts_seeds' => 'snack',
    ];

    /** GET /fitness/suggest?goal=lose_fat&level=beginner&days=4&preference=jain&budget=1 */
    public function suggest(Request $request): JsonResponse
    {
        if ($denied = $this->deny($request)) {
            return $denied;
        }

        $v = $request->validate([
            'goal' => ['required', Rule::in(array_keys(FitnessMatcher::GOALS))],
            'level' => ['nullable', Rule::in(array_keys(FitnessMatcher::LEVELS))],
            'days' => ['nullable', 'integer', 'min:1', 'max:7'],
            'preference' => ['nullable', Rule::in(array_keys(FitnessMatcher::PREF_OK))],
            'budget' => ['nullable', 'boolean'],
            'workout' => ['nullable', 'boolean'],
            'diet' => ['nullable', 'boolean'],
        ]);

        $out = ['workout' => null, 'workout_options' => [], 'diet' => null, 'diet_options' => []];

        if ($request->boolean('workout', true)) {
            $ranked = FitnessMatcher::workouts(
                WorkoutTemplate::query()->where('is_active', true)->get(),
                $v['goal'],
                $v['level'] ?? 'beginner',
                isset($v['days']) ? (int) $v['days'] : null,
            );
            $out['workout'] = $ranked[0] ?? null;
            $out['workout_options'] = array_map(fn ($r) => $r['template'], $ranked);
        }

        if ($request->boolean('diet', true)) {
            $ranked = FitnessMatcher::diets(
                DietTemplate::query()->where('is_active', true)->get(),
                $v['goal'],
                $v['preference'] ?? null,
                array_key_exists('budget', $v) && $v['budget'] !== null ? (bool) $v['budget'] : null,
            );
            $out['diet'] = $ranked[0] ?? null;
            $out['diet_options'] = array_map(fn ($r) => $r['template'], $ranked);
        }

        return response()->json($out);
    }

    /** GET /foods/{id}/similar?preference=jain — foods that can replace this one. */
    public function similarFoods(Request $request, int $id): JsonResponse
    {
        $request->validate(['preference' => ['nullable', Rule::in(array_keys(FitnessMatcher::PREF_OK))]]);
        $food = Food::query()->findOrFail($id);
        $group = self::FOOD_GROUPS[$food->category] ?? $food->category;
        $categories = array_keys(array_filter(self::FOOD_GROUPS, fn ($g) => $g === $group)) ?: [$food->category];
        $proteinShare = fn (Food $f) => $f->calories > 0 ? ($f->protein_g * 4) / $f->calories : 0;

        $foods = Food::query()
            ->where('is_active', true)
            ->whereIn('category', $categories)
            ->where('id', '!=', $food->id)
            ->get()
            ->filter(fn (Food $f) => FitnessMatcher::foodFits($f, $request->query('preference')))
            ->sortBy(fn (Food $f) => [$f->category === $food->category ? 0 : 1, round(abs($proteinShare($f) - $proteinShare($food)), 3)])
            ->take(8)
            ->values();

        return response()->json(['foods' => $foods]);
    }

    /** POST /diet-plans/{id}/swap-item {meal_index, item_index, food_id} — same calories, new food. */
    public function swapDietItem(Request $request, int $id): JsonResponse
    {
        if ($denied = $this->deny($request)) {
            return $denied;
        }

        $plan = MemberDietPlan::with('member')->findOrFail($id);
        $user = $request->user();
        if ($user->role === 'trainer' && (int) $plan->member?->assigned_trainer_id !== (int) $user->id) {
            return response()->json(['message' => 'This member is not assigned to you.'], 403);
        }

        $v = $request->validate([
            'meal_index' => ['required', 'integer', 'min:0'],
            'item_index' => ['required', 'integer', 'min:0'],
            'food_id' => ['required', 'integer'],
        ]);

        $meals = $plan->meals;
        $old = $meals[$v['meal_index']]['items'][$v['item_index']] ?? null;
        if ($old === null) {
            return response()->json(['message' => 'That meal item no longer exists. Refresh and try again.'], 422);
        }

        $food = Food::query()->where('is_active', true)->find($v['food_id']);
        if (!$food) {
            return response()->json(['message' => 'Food not found.'], 404);
        }
        if (!FitnessMatcher::foodFits($food, $plan->dietary_preference)) {
            return response()->json(['message' => 'This food does not match the member\'s diet preference.'], 422);
        }

        $amount = $this->amountForCalories($food, (float) ($old['calories'] ?? 0));
        $meals[$v['meal_index']]['items'][$v['item_index']] = FitnessLibrarySync::itemFromFood($food, $amount);

        $before = MealFormat::totals($plan->meals);
        $after = MealFormat::totals($meals);
        $plan->meals = $meals;
        // Targets follow the menu only when they were the menu's own totals (not set by hand).
        if (abs((int) $plan->target_calories - $before['calories']) <= 5) {
            $plan->target_calories = $after['calories'];
            $plan->target_protein_g = $after['protein_g'];
            $plan->target_carbs_g = $after['carbs_g'];
            $plan->target_fat_g = $after['fat_g'];
        }
        $plan->save();

        AuditLog::record('diet.item_swapped', [
            'diet_plan_id' => $plan->id,
            'member_id' => $plan->member_id,
            'from' => $old['name'] ?? null,
            'to' => $food->name,
        ]);

        return response()->json(['plan' => $plan->fresh(), 'item' => $meals[$v['meal_index']]['items'][$v['item_index']]]);
    }

    /** How much of `$food` gives about `$calories` (pieces whole, grams/ml to the nearest 10). */
    private function amountForCalories(Food $food, float $calories): float
    {
        $serving = max(0.01, (float) $food->serving_size);
        if ($calories <= 0 || $food->calories <= 0) {
            return $serving;
        }
        $raw = $serving * $calories / $food->calories;

        return in_array($food->serving_unit, ['piece', 'pieces', 'pc'], true)
            ? max(1, round($raw))
            : max(10, round($raw / 10) * 10);
    }

    private function deny(Request $request): ?JsonResponse
    {
        $role = $request->user()?->role;
        if (in_array($role, ['receptionist', 'front_desk', 'accountant', 'inventory_manager'], true)) {
            return response()->json(['message' => 'Only trainers and managers can plan workouts and diets.'], 403);
        }

        return null;
    }
}
