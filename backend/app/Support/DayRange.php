<?php

namespace App\Support;

use Carbon\Carbon;
use DateTimeInterface;
use Illuminate\Database\Query\Builder;

/**
 * Index-friendly replacement for whereDate().
 *
 * whereDate('col', '2026-12-08') compiles to DATE(col) = ?, which stops MySQL and
 * SQLite from using an index on col. whereOnDate() gives the same answer with a
 * plain range (col >= day AND col < next day), so the index is used.
 *
 * Bounds are bare 'Y-m-d' strings, which compare correctly against DATETIME and
 * DATE columns on MySQL, and against both 'Y-m-d' and 'Y-m-d H:i:s' text on SQLite.
 */
class DayRange
{
    public static function register(): void
    {
        Builder::macro('whereOnDate', function (string $column, $operator, $value = null, string $boolean = 'and') {
            /** @var Builder $this */
            if (func_num_args() === 2) {
                [$value, $operator] = [$operator, '='];
            }
            return DayRange::apply($this, $column, (string) $operator, $value, $boolean);
        });

        Builder::macro('orWhereOnDate', function (string $column, $operator, $value = null) {
            /** @var Builder $this */
            if (func_num_args() === 2) {
                [$value, $operator] = [$operator, '='];
            }
            return DayRange::apply($this, $column, (string) $operator, $value, 'or');
        });
    }

    public static function day($value): string
    {
        if ($value instanceof DateTimeInterface) {
            return $value->format('Y-m-d');
        }
        $value = (string) $value;
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) ? $value : Carbon::parse($value)->format('Y-m-d');
    }

    public static function apply(Builder $query, string $column, string $operator, $value, string $boolean = 'and'): Builder
    {
        // Empty is not "today" (Carbon::parse('') is now): keep whereDate()'s answer.
        if ($value === null || $value === '') {
            return $query->whereDate($column, $operator, $value, $boolean);
        }
        try {
            $day = self::day($value);
        } catch (\Throwable) {
            // Not a date (e.g. ?from=abc from a request): keep whereDate()'s old answer instead of a 500.
            return $query->whereDate($column, $operator, $value, $boolean);
        }
        $next = Carbon::parse($day)->addDay()->format('Y-m-d');

        return match ($operator) {
            '=' => $query->where(fn (Builder $q) => $q->where($column, '>=', $day)->where($column, '<', $next), null, null, $boolean),
            '<' => $query->where($column, '<', $day, $boolean),
            '<=' => $query->where($column, '<', $next, $boolean),
            '>' => $query->where($column, '>=', $next, $boolean),
            '>=' => $query->where($column, '>=', $day, $boolean),
            '!=', '<>' => $query->where(fn (Builder $q) => $q->where($column, '<', $day)->orWhere($column, '>=', $next), null, null, $boolean),
            default => throw new \InvalidArgumentException("Unsupported operator [{$operator}] for whereOnDate."),
        };
    }
}
