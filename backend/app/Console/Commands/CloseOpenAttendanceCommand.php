<?php

namespace App\Console\Commands;

use App\Console\Commands\Concerns\RunsPerGym;
use App\Models\AttendanceLog;
use App\Models\Gym;
use Illuminate\Console\Command;

class CloseOpenAttendanceCommand extends Command
{
    use RunsPerGym;

    protected $signature = 'gym:close-open-attendance';

    protected $description = 'Close open attendance check-ins from previous days at 23:59:59.';

    public function handle(): int
    {
        $now = now();
        $today = $now->toDateString();

        $this->runForEachActiveGym('gym:close-open-attendance', function (Gym $gym) use ($now, $today) {
            $openPriorLogs = AttendanceLog::where('gym_id', $gym->id)
                ->whereNull('check_out_at')
                ->whereOnDate('check_in_at', '<', $today)
                ->get();

            $closed = 0;
            foreach ($openPriorLogs as $log) {
                $checkoutAt = $log->check_in_at->copy()->setTime(23, 59, 59);
                $existingNote = trim((string) $log->notes);
                $note = $existingNote !== '' ? "{$existingNote} | Auto check-out" : 'Auto check-out';

                $log->update([
                    'check_out_at' => $checkoutAt,
                    'notes' => mb_substr($note, 0, 255),
                ]);
                $closed++;
            }

            $autoHours = (int) ($gym->settings['auto_checkout_hours'] ?? 0);
            if ($autoHours > 0) {
                $cutoff = $now->copy()->subHours($autoHours);
                $staleToday = AttendanceLog::where('gym_id', $gym->id)
                    ->whereNull('check_out_at')
                    ->whereOnDate('check_in_at', $today)
                    ->where('check_in_at', '<=', $cutoff)
                    ->get();

                foreach ($staleToday as $log) {
                    $existingNote = trim((string) $log->notes);
                    $note = $existingNote !== '' ? "{$existingNote} | Auto check-out" : 'Auto check-out';

                    $log->update([
                        'check_out_at' => $log->check_in_at->copy()->addHours($autoHours),
                        'notes' => mb_substr($note, 0, 255),
                    ]);
                    $closed++;
                }
            }

            return "{$closed} open log(s) closed";
        });

        return self::SUCCESS;
    }
}
