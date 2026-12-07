<?php

namespace App\Support;

use App\Models\DietTemplate;
use App\Models\Food;
use App\Models\WorkoutTemplate;
use Illuminate\Support\Collection;

/**
 * Picks the best ready-made plan for a simple goal.
 *
 * Safety rules:
 *  - a diet never breaks the member's food preference (Jain only gets Jain,
 *    veg never gets egg or meat, egg never gets meat);
 *  - a workout is never harder than the level asked for.
 * When nothing matches exactly the closest safe option is returned with exact = false.
 */
final class FitnessMatcher
{
    private const BALANCED = ['balanced', 'general_fitness', 'weight_management'];

    public const GOALS = [
        'lose_fat' => ['workout' => ['weight_loss', 'fat_loss'], 'diet' => ['fat_loss', 'weight_loss']],
        'gain_weight' => ['workout' => ['muscle_hypertrophy', 'muscle_gain'], 'diet' => ['muscle_gain']],
        'strength' => ['workout' => ['strength_training', 'strength'], 'diet' => ['muscle_gain', 'high_protein']],
        'beginner' => ['workout' => ['beginner_fitness'], 'diet' => self::BALANCED],
        'women' => ['workout' => ['women_fitness'], 'diet' => self::BALANCED],
        'senior' => ['workout' => ['senior_fitness'], 'diet' => self::BALANCED],
        'home' => ['workout' => ['home_workout'], 'diet' => self::BALANCED],
    ];

    public const LEVELS = ['beginner' => 1, 'intermediate' => 2, 'advanced' => 3];

    /** Template preferences a member with this preference may safely get. */
    public const PREF_OK = [
        'jain' => ['jain'],
        'vegan' => ['vegan'],
        'vegetarian' => ['vegetarian', 'jain'],
        'eggetarian' => ['eggetarian', 'vegetarian', 'jain'],
        'non_vegetarian' => ['non_vegetarian', 'eggetarian', 'vegetarian', 'jain'],
    ];

    /** @return array<int, array{template: WorkoutTemplate, exact: bool}> best first */
    public static function workouts(Collection $templates, string $goalKey, ?string $level, ?int $days, int $limit = 3): array
    {
        $aliases = self::GOALS[$goalKey]['workout'] ?? [];
        $wantLevel = self::LEVELS[$level ?? 'beginner'] ?? 1;

        $ranked = [];
        foreach ($templates as $t) {
            $tLevel = self::LEVELS[$t->difficulty] ?? 2;
            if ($tLevel > $wantLevel) {
                continue; // never harder than asked
            }
            $goalIdx = array_search($t->goal, $aliases, true);
            if ($goalIdx === false && $t->difficulty !== 'beginner') {
                continue; // off-goal fallbacks must be beginner-safe
            }
            $score = $goalIdx === false ? 20 : ($goalIdx === 0 ? 100 : 95);
            $score += $tLevel === $wantLevel ? 30 : 10;
            $score -= $days ? 8 * abs((int) $t->days_per_week - $days) : 0;
            $score += $t->gym_id ? 3 : 0;

            $exact = $goalIdx !== false && $tLevel === $wantLevel && (!$days || (int) $t->days_per_week === $days);
            $ranked[] = ['template' => $t, 'exact' => $exact, 'score' => $score, 'on_goal' => $goalIdx !== false];
        }

        return self::top($ranked, $limit);
    }

    /** @return array<int, array{template: DietTemplate, exact: bool}> best first */
    public static function diets(Collection $templates, string $goalKey, ?string $preference, ?bool $budget, int $limit = 3): array
    {
        $aliases = self::GOALS[$goalKey]['diet'] ?? self::BALANCED;
        $allowed = $preference ? (self::PREF_OK[$preference] ?? [$preference]) : null;

        $ranked = [];
        foreach ($templates as $t) {
            if ($allowed !== null && !in_array($t->dietary_preference, $allowed, true)) {
                continue; // never break a food preference
            }
            $goalIdx = array_search($t->goal, $aliases, true);
            $prefExact = $preference === null || $t->dietary_preference === $preference;
            $budgetOk = $budget === null || (bool) $t->is_budget === $budget;

            $score = $goalIdx === false ? 0 : ($goalIdx === 0 ? 100 : 95);
            $score += $prefExact ? 30 : 10;
            $score += $budgetOk ? 20 : 0;
            $score += $t->gym_id ? 3 : 0;

            $ranked[] = ['template' => $t, 'exact' => $goalIdx !== false && $prefExact && $budgetOk, 'score' => $score, 'on_goal' => $goalIdx !== false];
        }

        return self::top($ranked, $limit);
    }

    /** veg | egg | non_veg, from a food's tags. */
    public static function foodClass(Food $food): string
    {
        $tags = (array) $food->dietary_tags;
        if (in_array('egg', $tags, true)) {
            return 'egg';
        }

        return in_array('non_veg', $tags, true) ? 'non_veg' : 'veg';
    }

    public static function foodFits(Food $food, ?string $preference): bool
    {
        $class = self::foodClass($food);

        return match ($preference) {
            'jain' => in_array('jain', (array) $food->dietary_tags, true),
            'vegetarian', 'vegan' => $class === 'veg',
            'eggetarian' => $class !== 'non_veg',
            default => true,
        };
    }

    private static function top(array $ranked, int $limit): array
    {
        // Off-goal fallbacks only when nothing matches the goal.
        $onGoal = array_filter($ranked, fn ($r) => $r['on_goal']);
        if ($onGoal) {
            $ranked = array_values($onGoal);
        }

        usort($ranked, fn ($a, $b) => $b['score'] <=> $a['score'] ?: $b['template']->id <=> $a['template']->id);

        return array_map(
            fn ($r) => ['template' => $r['template'], 'exact' => $r['exact']],
            array_slice($ranked, 0, $limit)
        );
    }
}
