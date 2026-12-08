<?php

namespace App\Console\Commands;

use App\Console\Commands\Concerns\RunsPerGym;
use App\Models\Gym;
use App\Models\MemberMembership;
use Illuminate\Console\Command;

class EndFreezesCommand extends Command
{
    use RunsPerGym;

    protected $signature = 'gym:end-freezes';

    protected $description = 'Automatically unfreeze memberships whose planned freeze window ended before today.';

    public function handle(): int
    {
        $now = now();
        $today = $now->toDateString();

        $this->runForEachActiveGym('gym:end-freezes', function (Gym $gym) use ($now, $today) {
            $dueFreezes = MemberMembership::where('gym_id', $gym->id)
                ->where('status', 'frozen')
                ->whereNotNull('freeze_end_date')
                ->whereOnDate('freeze_end_date', '<', $today)
                ->get();

            $unfrozen = 0;
            foreach ($dueFreezes as $mm) {
                $mm->endFreeze($now, null);
                $unfrozen++;
            }

            return "{$unfrozen} freeze(s) ended";
        });

        return self::SUCCESS;
    }
}
