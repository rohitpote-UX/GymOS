<?php

namespace App\Console\Commands\Concerns;

use App\Models\Gym;
use App\Support\CurrentGym;
use Illuminate\Support\Facades\Log;

trait RunsPerGym
{
    /**
     * Run a callback for every active or trial gym inside CurrentGym scope,
     * isolating failures so one broken gym never blocks the rest.
     *
     * @param  callable(Gym): string  $callback
     */
    protected function runForEachActiveGym(string $jobName, callable $callback): void
    {
        $gyms = Gym::withoutGlobalScopes()
            ->whereIn('status', [Gym::STATUS_ACTIVE, Gym::STATUS_TRIAL])
            ->orderBy('id')
            ->get();

        foreach ($gyms as $gym) {
            try {
                $summary = CurrentGym::run($gym, fn () => $callback($gym));
                $this->line("[{$jobName}] {$gym->slug} (#{$gym->id}): {$summary}");
            } catch (\Throwable $e) {
                Log::error("[{$jobName}] Failed for gym #{$gym->id} ({$gym->slug}): {$e->getMessage()}", [
                    'gym_id' => $gym->id,
                    'exception' => $e,
                ]);
                $this->error("[{$jobName}] {$gym->slug} (#{$gym->id}): ERROR - {$e->getMessage()}");
            }
        }
    }
}
