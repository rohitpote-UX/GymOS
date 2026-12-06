<?php

namespace App\Jobs;

use App\Models\Gym;
use App\Models\Member;
use App\Services\WhatsAppService;
use App\Support\CurrentGym;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

class SendWhatsAppTemplateJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [15, 60, 180];

    public function __construct(
        public int $gymId,
        public int $reminderSendId,
        public string $templateName,
        public array $parameters = []
    ) {}

    public function handle(WhatsAppService $whatsAppService): void
    {
        $gym = Gym::find($this->gymId);
        if (!$gym || $gym->status === Gym::STATUS_SUSPENDED || $gym->trashed()) {
            return;
        }

        $send = DB::table('reminder_sends')
            ->where('gym_id', $this->gymId)
            ->where('id', $this->reminderSendId)
            ->first();

        if (!$send || $send->status !== 'queued') {
            return;
        }

        // Rate limit 20 messages per minute per gym
        $rateKey = "wa-api-gym:{$this->gymId}";
        if (RateLimiter::tooManyAttempts($rateKey, 20)) {
            $this->release(RateLimiter::availableIn($rateKey) ?: 60);
            return;
        }
        RateLimiter::hit($rateKey, 60);

        CurrentGym::run($gym, function () use ($gym, $send, $whatsAppService) {
            $member = $send->member_id ? Member::find($send->member_id) : null;
            if ($member && $member->do_not_message) {
                DB::table('reminder_sends')->where('id', $send->id)->update([
                    'status' => 'skipped',
                    'updated_at' => now(),
                ]);
                return;
            }

            $recipientName = $member ? $member->full_name : 'Member';
            $result = $whatsAppService->sendApprovedTemplate(
                $gym,
                (string) $send->phone,
                $recipientName,
                (string) $send->rule_key,
                $this->templateName,
                (string) $send->language,
                $this->parameters,
                (string) $send->message,
                $send->branch_id ? (int) $send->branch_id : null
            );

            $log = $result['log'] ?? null;
            $status = $result['status'] === 'sent' ? 'sent' : 'failed';

            DB::table('reminder_sends')->where('id', $send->id)->update([
                'status' => $status,
                'whatsapp_log_id' => $log?->id,
                'opened_at' => now(),
                'confirmed_at' => $status === 'sent' ? now() : null,
                'updated_at' => now(),
            ]);
        });
    }
}
