<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// -------------------------------------------------------------
// GYM BUSINESS OS — DAILY SCHEDULED AUTOMATION (Asia/Kolkata)
// -------------------------------------------------------------

// 1. Prune expired Sanctum API tokens daily
Schedule::command('sanctum:prune-expired --hours=48')
    ->daily()
    ->timezone('Asia/Kolkata');

// 2. Expire past-due memberships and sync member statuses
Schedule::command('gym:expire-memberships')
    ->dailyAt('00:05')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();

// 3. End completed membership freezes and shift expiry dates
Schedule::command('gym:end-freezes')
    ->dailyAt('00:10')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();

// 4. Close forgotten attendance logs from prior days
Schedule::command('gym:close-open-attendance')
    ->dailyAt('00:15')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();

// 5. Build daily staff follow-up worklist
Schedule::command('gym:build-worklist')
    ->dailyAt('06:00')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();

// 6. Queue automated WhatsApp reminders (or warm daily run counts)
Schedule::command('gym:queue-reminders')
    ->dailyAt('08:45')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();

// 7. Create monthly recurring expense drafts for staff confirmation
Schedule::command('gym:draft-recurring-expenses')
    ->dailyAt('06:00')
    ->timezone('Asia/Kolkata')
    ->withoutOverlapping()
    ->onOneServer();
