<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

class NumberSequence
{
    /**
     * Generate the next atomic, locked, per-gym (and Indian financial-year where applicable) number.
     * Must be called inside or outside a transaction; safe under concurrent requests.
     */
    public static function next(int $gymId, string $type): string
    {
        $now = now();
        [$period, $fyStart, $fyEnd] = self::resolvePeriod($type, $now);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $row = DB::table('number_sequences')
                ->where('gym_id', $gymId)
                ->where('type', $type)
                ->where('period', $period)
                ->lockForUpdate()
                ->first();

            if (!$row) {
                $seed = self::seedInitialValue($gymId, $type, $period, $fyStart, $fyEnd);
                try {
                    DB::transaction(function () use ($gymId, $type, $period, $seed, $now) {
                        DB::table('number_sequences')->insert([
                            'gym_id' => $gymId,
                            'type' => $type,
                            'period' => $period,
                            'last_value' => $seed,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    });
                } catch (QueryException $e) {
                    // Concurrent transaction inserted first; retry lockForUpdate cleanly.
                    continue;
                }

                $row = DB::table('number_sequences')
                    ->where('gym_id', $gymId)
                    ->where('type', $type)
                    ->where('period', $period)
                    ->lockForUpdate()
                    ->first();

                if (!$row) {
                    continue;
                }
            }

            $nextValue = ((int) $row->last_value) + 1;
            DB::table('number_sequences')
                ->where('id', $row->id)
                ->update([
                    'last_value' => $nextValue,
                    'updated_at' => $now,
                ]);

            return self::format($type, $period, $nextValue);
        }

        throw new \RuntimeException("Unable to allocate sequence number for gym {$gymId} ({$type}/{$period}).");
    }

    /**
     * Format the Indian financial year string ("26-27" for Apr 2026 - Mar 2027).
     */
    public static function indianFinancialYear(?Carbon $date = null): string
    {
        $d = $date ?? now();
        $startYear = $d->month >= 4 ? $d->year : $d->year - 1;

        return sprintf('%02d-%02d', $startYear % 100, ($startYear + 1) % 100);
    }

    /**
     * @return array{0: string, 1: string, 2: string}
     */
    private static function resolvePeriod(string $type, Carbon $date): array
    {
        if (!in_array($type, ['invoice', 'receipt', 'refund', 'member'], true)) {
            throw new \InvalidArgumentException("Unsupported number sequence type: {$type}");
        }

        if ($type === 'member') {
            return ['all', '1970-01-01', '2999-12-31'];
        }

        $startYear = $date->month >= 4 ? $date->year : $date->year - 1;
        $fy = sprintf('%02d-%02d', $startYear % 100, ($startYear + 1) % 100);
        $fyStart = sprintf('%04d-04-01', $startYear);
        $fyEnd = sprintf('%04d-03-31', $startYear + 1);

        return [$fy, $fyStart, $fyEnd];
    }

    private static function format(string $type, string $period, int $value): string
    {
        return match ($type) {
            'invoice' => "INV/{$period}/" . str_pad((string) $value, 5, '0', STR_PAD_LEFT),
            'receipt' => "REC/{$period}/" . str_pad((string) $value, 5, '0', STR_PAD_LEFT),
            'refund' => "RFD/{$period}/" . str_pad((string) $value, 5, '0', STR_PAD_LEFT),
            'member' => 'MEM-' . str_pad((string) $value, 4, '0', STR_PAD_LEFT),
        };
    }

    private static function seedInitialValue(
        int $gymId,
        string $type,
        string $period,
        string $fyStart,
        string $fyEnd
    ): int {
        if ($type === 'member') {
            $codes = Member::withTrashed()
                ->withoutGlobalScopes()
                ->where('gym_id', $gymId)
                ->pluck('member_code');

            $max = 0;
            foreach ($codes as $code) {
                if (preg_match('/^MEM-(\d+)$/', (string) $code, $m)) {
                    $max = max($max, (int) $m[1]);
                }
            }

            return $max > 0 ? $max : $codes->count();
        }

        if ($type === 'invoice') {
            $numbers = Invoice::withoutGlobalScopes()
                ->where('gym_id', $gymId)
                ->pluck('invoice_number');

            $max = 0;
            $pattern = '#^INV/' . preg_quote($period, '#') . '/(\d+)$#';
            foreach ($numbers as $num) {
                if (preg_match($pattern, (string) $num, $m)) {
                    $max = max($max, (int) $m[1]);
                }
            }

            if ($max > 0) {
                return $max;
            }

            return Invoice::withoutGlobalScopes()
                ->where('gym_id', $gymId)
                ->whereOnDate('invoice_date', '>=', $fyStart)
                ->whereOnDate('invoice_date', '<=', $fyEnd)
                ->count();
        }

        $isRefund = $type === 'refund';
        $prefix = $isRefund ? 'RFD' : 'REC';
        $query = Payment::withoutGlobalScopes()
            ->where('gym_id', $gymId);

        if ($isRefund) {
            $query->where('type', 'refund');
        } else {
            $query->where('type', '!=', 'refund');
        }

        $numbers = (clone $query)->pluck('receipt_number');
        $max = 0;
        $pattern = '#^' . $prefix . '/' . preg_quote($period, '#') . '/(\d+)$#';
        foreach ($numbers as $num) {
            if (preg_match($pattern, (string) $num, $m)) {
                $max = max($max, (int) $m[1]);
            }
        }

        if ($max > 0) {
            return $max;
        }

        return (clone $query)
            ->whereOnDate('payment_date', '>=', $fyStart)
            ->whereOnDate('payment_date', '<=', $fyEnd)
            ->count();
    }
}
