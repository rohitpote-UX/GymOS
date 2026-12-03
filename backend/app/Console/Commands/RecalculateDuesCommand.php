<?php

namespace App\Console\Commands;

use App\Models\Gym;
use App\Models\Member;
use App\Support\CurrentGym;
use Illuminate\Console\Command;

class RecalculateDuesCommand extends Command
{
    protected $signature = 'gym:recalculate-dues {--gym= : Specific Gym ID to recalculate}';

    protected $description = 'Recalculate member billed, paid, and outstanding balances from open invoices and POS orders';

    public function handle(): int
    {
        $gymOption = $this->option('gym');
        $gymQuery = Gym::withoutGlobalScopes();
        if ($gymOption !== null && $gymOption !== '') {
            $gymQuery->where('id', (int) $gymOption);
        }

        $gyms = $gymQuery->orderBy('id')->get();
        $totalMembers = 0;
        $updatedMembers = 0;

        foreach ($gyms as $gym) {
            $gymMembers = 0;
            $gymChanged = 0;

            CurrentGym::run($gym, function () use ($gym, &$gymMembers, &$gymChanged) {
                Member::where('gym_id', $gym->id)
                    ->orderBy('id')
                    ->chunkById(200, function ($members) use (&$gymMembers, &$gymChanged) {
                        foreach ($members as $member) {
                            $before = round((float) $member->outstanding_balance, 2);
                            $member->recalculateBalances();
                            $after = round((float) $member->fresh()->outstanding_balance, 2);

                            $gymMembers++;
                            if (abs($before - $after) > 0.005) {
                                $gymChanged++;
                            }
                        }
                    });
            });

            $totalMembers += $gymMembers;
            $updatedMembers += $gymChanged;
            $this->line("Gym #{$gym->id} ({$gym->name}): checked {$gymMembers} members, updated {$gymChanged} dues.");
        }

        $this->info("Completed. Checked {$totalMembers} members across {$gyms->count()} gym(s); {$updatedMembers} balance(s) updated.");

        return self::SUCCESS;
    }
}
