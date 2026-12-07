<?php

namespace App\Support;

/**
 * One meal format for diet templates and member diet plans.
 *
 * Three readers grew up with different field names (builder: slot_name / time_hint /
 * food_name, member app: slot / slot_title / time, seed templates: name + numeric
 * quantity + unit). Every slot and item is stored and returned with all of them, so
 * old and new screens keep working and every slot has a stable `slot` key for meal logs.
 */
final class MealFormat
{
    private const UNIT_SHORT = ['grams' => 'g', 'gram' => 'g', 'g' => 'g', 'ml' => 'ml', 'piece' => 'pc', 'pieces' => 'pc', 'pc' => 'pc'];

    public static function normalize(mixed $meals): array
    {
        if (!is_array($meals)) {
            return [];
        }

        $out = [];
        $usedKeys = [];
        foreach (array_values($meals) as $i => $m) {
            if (!is_array($m)) {
                continue;
            }
            $title = self::firstFilled($m, ['slot_name', 'slot_title']);
            $slot = self::firstFilled($m, ['slot']) ?? ($title ? self::slotKey($title) : 'meal_' . ($i + 1));
            $slot = self::slotKey($slot);
            if (isset($usedKeys[$slot])) {
                $slot = substr($slot, 0, 36) . '_' . ($i + 1);
            }
            $usedKeys[$slot] = true;
            $title = $title ?: ucfirst(str_replace('_', ' ', $slot));
            $time = self::firstFilled($m, ['time_hint', 'time']);

            $items = [];
            foreach (($m['items'] ?? []) as $it) {
                if (is_array($it)) {
                    $items[] = self::item($it);
                }
            }

            $out[] = [
                'slot' => $slot,
                'slot_title' => $title,
                'slot_name' => $title,
                'time' => $time,
                'time_hint' => $time,
                'items' => $items,
            ];
        }

        return $out;
    }

    public static function item(array $it): array
    {
        $name = (string) (self::firstFilled($it, ['food_name', 'name']) ?? '');
        if (isset($it['food_name'], $it['name']) && $it['food_name'] !== $it['name']) {
            // Renamed by hand in the builder: the linked food and its translations no longer apply.
            unset($it['food_id'], $it['name_hi'], $it['name_mr']);
        }
        $unit = $it['unit'] ?? null;
        $amount = isset($it['amount']) && is_numeric($it['amount'])
            ? (float) $it['amount']
            : (isset($it['quantity']) && is_numeric($it['quantity']) ? (float) $it['quantity'] : null);
        $quantity = $it['quantity'] ?? '';
        if (is_numeric($quantity)) {
            $quantity = self::label((float) $quantity, $unit);
        }

        return array_merge($it, [
            'name' => $name,
            'food_name' => $name,
            'quantity' => (string) $quantity,
            'amount' => $amount,
            'unit' => $unit,
            'calories' => (int) round((float) ($it['calories'] ?? 0)),
            'protein' => round((float) ($it['protein'] ?? 0), 1),
            'carbs' => round((float) ($it['carbs'] ?? 0), 1),
            'fat' => round((float) ($it['fat'] ?? 0), 1),
        ]);
    }

    /** "2 roti", "1 katori", "150 g" … */
    public static function label(float $amount, ?string $unit, ?string $household = null, ?float $servingSize = null): string
    {
        $n = fmod($amount, 1.0) === 0.0 ? (string) (int) $amount : rtrim(rtrim(number_format($amount, 1, '.', ''), '0'), '.');
        $short = self::UNIT_SHORT[strtolower((string) $unit)] ?? (string) $unit;

        if ($household) {
            if ($short === 'pc' && preg_match('/^1\s+(.+)$/u', $household, $mm)) {
                return "{$n} {$mm[1]}";
            }
            if ($servingSize && abs($amount - $servingSize) < 0.01) {
                return $household;
            }
        }

        return trim("{$n} {$short}");
    }

    /** Sum of all items: calories, protein_g, carbs_g, fat_g. */
    public static function totals(array $meals): array
    {
        $t = ['calories' => 0.0, 'protein_g' => 0.0, 'carbs_g' => 0.0, 'fat_g' => 0.0];
        foreach ($meals as $m) {
            foreach (($m['items'] ?? []) as $it) {
                $t['calories'] += (float) ($it['calories'] ?? 0);
                $t['protein_g'] += (float) ($it['protein'] ?? 0);
                $t['carbs_g'] += (float) ($it['carbs'] ?? 0);
                $t['fat_g'] += (float) ($it['fat'] ?? 0);
            }
        }

        return array_map(fn ($v) => (int) round($v), $t);
    }

    public static function slotKey(string $value): string
    {
        $key = trim((string) preg_replace('/[^a-z0-9]+/', '_', strtolower($value)), '_');

        return substr($key !== '' ? $key : 'meal', 0, 40);
    }

    private static function firstFilled(array $a, array $keys): ?string
    {
        foreach ($keys as $k) {
            if (isset($a[$k]) && $a[$k] !== '' && !is_array($a[$k])) {
                return (string) $a[$k];
            }
        }

        return null;
    }
}
