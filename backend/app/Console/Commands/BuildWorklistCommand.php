<?php

namespace App\Console\Commands;

use App\Console\Commands\Concerns\RunsPerGym;
use App\Models\Gym;
use App\Services\WorklistService;
use Illuminate\Console\Command;

class BuildWorklistCommand extends Command
{
    use RunsPerGym;

    protected $signature = 'gym:build-worklist';

    protected $description = 'Build today\'s daily follow-up worklist per gym and auto-close resolved items.';

    public function handle(WorklistService $worklistService): int
    {
        $now = now();

        $this->runForEachActiveGym('gym:build-worklist', function (Gym $gym) use ($worklistService, $now) {
            $summary = $worklistService->build($gym, $now);

            return "created={$summary['created']}, resolved={$summary['resolved']}, active=" . array_sum($summary['active_by_type']);
        });

        return self::SUCCESS;
    }
}
