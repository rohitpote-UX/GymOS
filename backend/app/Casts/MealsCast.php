<?php

namespace App\Casts;

use App\Support\MealFormat;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;

/** JSON meals column that always reads and writes the MealFormat shape. */
class MealsCast implements CastsAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): array
    {
        $decoded = is_string($value) ? json_decode($value, true) : $value;

        return MealFormat::normalize($decoded);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value === null) {
            return null;
        }
        if (is_string($value)) {
            $value = json_decode($value, true);
        }

        return json_encode(MealFormat::normalize($value), JSON_UNESCAPED_UNICODE);
    }
}
