<?php

namespace App\Console\Commands;

use App\Models\Gym;
use App\Services\ReminderService;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Console\Command;

class QueueRemindersCommand extends Command
{
    protected $signature = 'gym:queue-reminders {--gym_id=} {--at=}';
    protected $description = 'Queue daily WhatsApp reminders for API-enabled gyms or warm run counts for free gyms.';

    public function handle(ReminderService $service): int
    {
        $gymId = $this->option('gym_id');
        $atOption = $this->option('at');
        $nowIst = $atOption ? Carbon::parse($atOption, 'Asia/Kolkata') : Carbon::now('Asia/Kolkata');

        $gyms = Gym::whereIn('status', [Gym::STATUS_ACTIVE, Gym::STATUS_TRIAL])
            ->when($gymId, fn ($q) => $q->where('id', (int) $gymId))
            ->get();

        $totalQueued = 0;
        $totalWarm = 0;

        foreach ($gyms as $gym) {
            $res = CurrentGym::run($gym, fn () => $service->queueForGym($gym, $nowIst));
            $totalQueued += (int) ($res['queued'] ?? 0);
            $totalWarm += (int) ($res['cached_count'] ?? 0);
        }

        $this->info("Processed {$gyms->count()} gyms. Queued API: {$totalQueued}, Warmed link counts: {$totalWarm}.");
        return self::SUCCESS;
    }
}
