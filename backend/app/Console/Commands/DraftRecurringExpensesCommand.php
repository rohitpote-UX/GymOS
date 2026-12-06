<?php

namespace App\Console\Commands;

use App\Models\Expense;
use App\Models\Gym;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Console\Command;

class DraftRecurringExpensesCommand extends Command
{
    protected $signature = 'gym:draft-recurring-expenses {--date=}';
    protected $description = 'Create monthly recurring expense drafts on the scheduled day of month (idempotent).';

    public function handle(): int
    {
        $today = $this->option('date')
            ? Carbon::parse((string) $this->option('date'), 'Asia/Kolkata')->startOfDay()
            : Carbon::now('Asia/Kolkata')->startOfDay();

        $dayOfMonth = (int) $today->day;
        $daysInMonth = (int) $today->daysInMonth;
        $monthStart = $today->copy()->startOfMonth()->toDateString();
        $monthEnd = $today->copy()->endOfMonth()->toDateString();

        $createdCount = 0;

        $gyms = Gym::whereIn('status', [Gym::STATUS_ACTIVE, Gym::STATUS_TRIAL])->get();
        foreach ($gyms as $gym) {
            $createdCount += CurrentGym::run($gym, function () use ($gym, $today, $dayOfMonth, $daysInMonth, $monthStart, $monthEnd) {
                $sources = Expense::where('gym_id', $gym->id)
                    ->where('repeat_monthly', true)
                    ->where('is_draft', false)
                    ->get();

                $count = 0;
                foreach ($sources as $src) {
                    $srcDate = Carbon::parse($src->expense_date)->startOfDay();
                    // Only fire in months strictly after the source expense month
                    if ($srcDate->format('Y-m') >= $today->format('Y-m')) {
                        continue;
                    }

                    // Match target day (clamp 29/30/31 to end of short month)
                    $targetDay = min((int) $srcDate->day, $daysInMonth);
                    if ($dayOfMonth !== $targetDay) {
                        continue;
                    }

                    // Idempotent: one draft or confirmed copy per source per month
                    $alreadyExists = Expense::where('gym_id', $gym->id)
                        ->where('repeat_of_id', $src->id)
                        ->whereBetween('expense_date', [$monthStart, $monthEnd])
                        ->exists();

                    if ($alreadyExists) {
                        continue;
                    }

                    $copy = new Expense([
                        'gym_id' => $gym->id,
                        'branch_id' => $src->branch_id,
                        'category' => $src->category,
                        'title' => $src->title,
                        'amount' => $src->amount,
                        'payment_mode' => $src->payment_mode,
                        'expense_date' => $today->toDateString(),
                        'vendor_name' => $src->vendor_name,
                        'notes' => $src->notes,
                        'recorded_by_user_id' => $src->recorded_by_user_id,
                    ]);
                    $copy->forceFill([
                        'repeat_monthly' => false,
                        'repeat_of_id' => $src->id,
                        'is_draft' => true,
                    ])->save();
                    $count++;
                }
                return $count;
            });
        }

        $this->info("Created {$createdCount} recurring expense draft(s).");
        return self::SUCCESS;
    }
}
