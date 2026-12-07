<?php

namespace App\Console\Commands;

use App\Services\FitnessLibrarySync;
use Illuminate\Console\Command;

class SyncFitnessLibraryCommand extends Command
{
    protected $signature = 'gym:sync-fitness-library';

    protected $description = 'Add or refresh the built-in Indian exercises, foods, workout templates and diet templates (safe to run again).';

    public function handle(): int
    {
        $counts = (new FitnessLibrarySync())->run();

        foreach ($counts as $kind => $n) {
            $this->line(str_pad(str_replace('_', ' ', $kind), 20) . " {$n} added or updated");
        }
        $this->info('Fitness library is up to date.');

        return self::SUCCESS;
    }
}
