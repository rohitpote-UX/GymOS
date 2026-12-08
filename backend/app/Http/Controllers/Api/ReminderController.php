<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionItem;
use App\Models\AuditLog;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\PaymentReminder;
use App\Models\WhatsAppTemplate;
use App\Services\ReminderService;
use App\Services\WhatsAppService;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class ReminderController extends Controller
{
    public function __construct(protected ReminderService $service) {}

    /**
     * Today's prioritized reminder run (<= 8 SQL queries).
     */
    public function run(Request $request): JsonResponse
    {
        $gym = CurrentGym::get() ?? Gym::findOrFail(CurrentGym::require());
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        $validated = $request->validate([
            // Optional paging: without `limit` the whole list comes back as before.
            'limit' => ['sometimes', 'integer', 'min:1', 'max:200'],
            'focus_member_id' => ['sometimes', 'integer', 'min:1'],
        ]);
        $run = $this->service->buildRun(
            $gym,
            $branchId ? (int) $branchId : null,
            null,
            isset($validated['limit']) ? (int) $validated['limit'] : null,
            isset($validated['focus_member_id']) ? (int) $validated['focus_member_id'] : null,
        );
        $creds = WhatsAppService::resolveApiCredentials($gym);

        return response()->json([
            'total' => $run['total'],
            'done_today' => $run['done_today'],
            'remaining' => $run['remaining'],
            'items' => $run['items'],
            'api_enabled' => $creds['configured'],
        ]);
    }

    /**
     * 7-day payment attribution figure + summary counts for honest reporting.
     */
    public function stats(Request $request): JsonResponse
    {
        $gymId = CurrentGym::require();
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        $revenue = $this->service->attributedRevenue7d($gymId, $branchId ? (int) $branchId : null);

        $sinceWeek = now('Asia/Kolkata')->startOfWeek()->setTimezone(config('app.timezone', 'UTC'));
        $counts = DB::table('reminder_sends')
            ->selectRaw("
                COUNT(CASE WHEN status IN ('confirmed','sent','delivered','read') THEN 1 END) as sent_week,
                COUNT(CASE WHEN status = 'opened' THEN 1 END) as opened_week,
                COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_week
            ")
            ->where('gym_id', $gymId)
            ->where('created_at', '>=', $sinceWeek)
            ->first();

        return response()->json([
            'attributed_revenue_7d' => $revenue,
            'sent_this_week' => (int) ($counts->sent_week ?? 0),
            'opened_this_week' => (int) ($counts->opened_week ?? 0),
            'failed_this_week' => (int) ($counts->failed_week ?? 0),
        ]);
    }

    /**
     * Open WhatsApp link for one member reminder (creates `opened` row, returns `wa_url`).
     */
    public function open(Request $request): JsonResponse
    {
        $gym = CurrentGym::get() ?? Gym::findOrFail(CurrentGym::require());
        $validated = $request->validate([
            'member_id' => ['required', 'integer'],
            'rule_key' => ['required', 'string', 'in:due_before,due_today,due_after,plan_ending,plan_ended,winback,absent,birthday,new_member,manual'],
            'message' => ['nullable', 'string', 'max:1500'],
            'language' => ['nullable', 'string', 'in:en,hi,mr'],
            'amount_due' => ['nullable', 'numeric', 'min:0'],
            'action_item_id' => ['nullable', 'integer'],
        ]);

        $member = Member::where('gym_id', $gym->id)->findOrFail((int) $validated['member_id']);
        if (!empty($member->do_not_message)) {
            return response()->json(['message' => 'Member has opted out of reminders.'], 422);
        }

        $digits = preg_replace('/\D/', '', (string) $member->phone) ?? '';
        if (strlen($digits) < 10) {
            return response()->json(['message' => 'Member does not have a valid 10-digit mobile number.'], 422);
        }

        $lang = $validated['language']
            ?? DB::table('users')
                ->where('gym_id', $gym->id)
                ->where('member_id', $member->id)
                ->where('role', 'member')
                ->value('language')
            ?? ($gym->settings['language'] ?? 'en');

        if (!in_array($lang, ['en', 'hi', 'mr'], true)) {
            $lang = 'en';
        }

        $message = trim((string) ($validated['message'] ?? ''));
        if ($message === '') {
            // Build just this member's message (focus + limit 1) instead of everyone's.
            $run = $this->service->buildRun($gym, null, null, 1, $member->id);
            $matched = collect($run['items'])->firstWhere('member_id', $member->id);
            $message = $matched['message'] ?? "Hi {$member->first_name}, quick reminder from {$gym->name}.";
        }

        $now = now();
        $sendId = DB::table('reminder_sends')->insertGetId([
            'gym_id' => $gym->id,
            'branch_id' => $member->primary_branch_id,
            'member_id' => $member->id,
            'rule_key' => $validated['rule_key'],
            'phone' => substr($digits, -10),
            'language' => $lang,
            'message' => $message,
            'channel' => 'wa_link',
            'status' => 'opened',
            'action_item_id' => $validated['action_item_id'] ?? null,
            'amount_due' => $validated['amount_due'] ?? null,
            'sent_by_user_id' => $request->user()?->id,
            'opened_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        Cache::forget("reminder_run_count:{$gym->id}");

        return response()->json([
            'id' => $sendId,
            'status' => 'opened',
            'wa_url' => WhatsAppService::buildWaUrl($digits, $message),
        ], 201);
    }

    /**
     * Record honest outcome after staff returns from WhatsApp.
     */
    public function result(Request $request, int $id): JsonResponse
    {
        $gymId = CurrentGym::require();
        $send = DB::table('reminder_sends')->where('gym_id', $gymId)->where('id', $id)->first();
        if (!$send) {
            return response()->json(['message' => 'Reminder not found.'], 404);
        }

        $validated = $request->validate([
            'result' => ['required', 'string', 'in:confirmed,skipped,wrong_number,later'],
        ]);

        $outcome = $validated['result'];
        $now = now();
        $updates = [
            'status' => $outcome,
            'updated_at' => $now,
        ];
        if ($outcome === 'confirmed') {
            $updates['confirmed_at'] = $now;
        }

        DB::table('reminder_sends')->where('id', $send->id)->update($updates);
        Cache::forget("reminder_run_count:{$gymId}");

        $actionItemId = null;

        if ($outcome === 'confirmed' && $send->invoice_id) {
            $invoice = Invoice::where('gym_id', $gymId)->find($send->invoice_id);
            if ($invoice) {
                PaymentReminder::create([
                    'gym_id' => $gymId,
                    'branch_id' => $send->branch_id,
                    'member_id' => $send->member_id,
                    'invoice_id' => $invoice->id,
                    'phone' => $send->phone,
                    'channel' => 'whatsapp',
                    'language' => $send->language,
                    'amount_due' => $send->amount_due ?? $invoice->balance_due,
                    'message' => $send->message,
                    'status' => 'sent',
                    'sent_by_user_id' => $request->user()?->id,
                ]);
            }
        }

        if ($outcome === 'confirmed' && $send->action_item_id) {
            ActionItem::where('gym_id', $gymId)
                ->where('id', $send->action_item_id)
                ->update([
                    'status' => 'resolved',
                    'resolution_notes' => 'WhatsApp reminder confirmed sent',
                    'resolved_at' => $now,
                    'resolved_by_user_id' => $request->user()?->id,
                ]);
        }

        if ($outcome === 'later' && $send->action_item_id) {
            ActionItem::where('gym_id', $gymId)
                ->where('id', $send->action_item_id)
                ->update([
                    'due_date' => now('Asia/Kolkata')->addDay()->toDateString(),
                    'resolution_notes' => 'Deferred to tomorrow',
                ]);
        }

        if ($outcome === 'wrong_number' && $send->member_id) {
            $member = Member::where('gym_id', $gymId)->find($send->member_id);
            $name = $member ? $member->full_name : "Member #{$send->member_id}";
            $item = $this->service->createFixPhoneActionItem(
                $gymId,
                $send->branch_id ? (int) $send->branch_id : null,
                (int) $send->member_id,
                $name,
                (string) $send->phone
            );
            $actionItemId = $item->id;
        }

        return response()->json([
            'id' => $send->id,
            'status' => $outcome,
            'action_item_id' => $actionItemId,
        ]);
    }

    /**
     * List plain-word reminder rules for the gym.
     */
    public function rules(): JsonResponse
    {
        $gymId = CurrentGym::require();
        $rules = $this->service->ensureDefaultRules($gymId)->values();
        $first = $rules->first();

        return response()->json([
            'rules' => $rules,
            'quiet_start' => $first['quiet_start'] ?? '09:00',
            'quiet_end' => $first['quiet_end'] ?? '20:00',
        ]);
    }

    /**
     * Update reminder rule switches, day offsets, and quiet hours.
     */
    public function updateRules(Request $request): JsonResponse
    {
        $gymId = CurrentGym::require();
        $this->service->ensureDefaultRules($gymId);

        $validated = $request->validate([
            'rules' => ['required', 'array'],
            'rules.*.rule_key' => ['required', 'string', 'in:due_before,due_today,due_after,plan_ending,plan_ended,winback,absent,birthday,new_member'],
            'rules.*.enabled' => ['required', 'boolean'],
            'rules.*.days' => ['nullable', 'array'],
            'rules.*.days.*' => ['integer', 'min:0', 'max:90'],
            'quiet_start' => ['nullable', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'quiet_end' => ['nullable', 'string', 'regex:/^\d{2}:\d{2}$/'],
        ]);

        $quietStart = $validated['quiet_start'] ?? '09:00';
        $quietEnd = $validated['quiet_end'] ?? '20:00';
        $now = now();

        foreach ($validated['rules'] as $row) {
            DB::table('reminder_rules')
                ->where('gym_id', $gymId)
                ->where('rule_key', $row['rule_key'])
                ->update([
                    'enabled' => (bool) $row['enabled'],
                    'days' => json_encode(array_values(array_unique(array_map('intval', $row['days'] ?? [])))),
                    'quiet_start' => $quietStart,
                    'quiet_end' => $quietEnd,
                    'updated_by_user_id' => $request->user()?->id,
                    'updated_at' => $now,
                ]);
        }

        AuditLog::record('reminder_rules.updated', ['rules_count' => count($validated['rules'])]);

        return $this->rules();
    }

    /**
     * Reset a WhatsApp template body to its clean default copy.
     */
    public function resetTemplate(int $id): JsonResponse
    {
        $gymId = CurrentGym::require();
        $template = WhatsAppTemplate::where('gym_id', $gymId)->findOrFail($id);
        $defaults = WhatsAppService::defaultTemplates($template->language ?: 'en');
        $body = $defaults[$template->category]['body']
            ?? WhatsAppService::defaultTemplates('en')[$template->category]['body']
            ?? null;

        if (!$body) {
            return response()->json(['message' => 'No default available for this template.'], 422);
        }

        $template->update(['body_text' => $body]);

        return response()->json([
            'message' => 'Template reset to default.',
            'template' => $template->fresh(),
        ]);
    }

    /**
     * Read WhatsApp Business API settings cleanly (never exposes raw token).
     */
    public function getApiSettings(): JsonResponse
    {
        $gym = CurrentGym::get() ?? Gym::findOrFail(CurrentGym::require());
        $cfg = $gym->settings['whatsapp_api'] ?? [];

        return response()->json([
            'enabled' => (bool) ($cfg['enabled'] ?? false),
            'phone_number_id' => (string) ($cfg['phone_number_id'] ?? ''),
            'has_token' => !empty($cfg['access_token_encrypted']),
            'template_names' => is_array($cfg['template_names'] ?? null) ? $cfg['template_names'] : [],
        ]);
    }

    /**
     * Save per-gym encrypted WhatsApp Business API settings (`whatsapp.manage` only).
     */
    public function updateApiSettings(Request $request): JsonResponse
    {
        $gym = Gym::findOrFail(CurrentGym::require());
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'phone_number_id' => ['nullable', 'string', 'max:80'],
            'access_token' => ['nullable', 'string', 'max:500'],
            'clear_token' => ['nullable', 'boolean'],
            'template_names' => ['nullable', 'array'],
        ]);

        $settings = $gym->settings ?? [];
        $prev = is_array($settings['whatsapp_api'] ?? null) ? $settings['whatsapp_api'] : [];
        $encToken = $prev['access_token_encrypted'] ?? null;

        if (!empty($validated['clear_token'])) {
            $encToken = null;
        } elseif (!empty($validated['access_token'])) {
            $encToken = Crypt::encryptString(trim($validated['access_token']));
        }

        $settings['whatsapp_api'] = [
            'enabled' => (bool) $validated['enabled'],
            'phone_number_id' => trim((string) ($validated['phone_number_id'] ?? '')),
            'access_token_encrypted' => $encToken,
            'template_names' => is_array($validated['template_names'] ?? null)
                ? array_filter($validated['template_names'], fn ($v) => is_string($v) && trim($v) !== '')
                : ($prev['template_names'] ?? []),
        ];

        $gym->settings = $settings;
        $gym->save();

        AuditLog::record('whatsapp_api_settings.updated', [
            'enabled' => (bool) $validated['enabled'],
            'has_token' => !empty($encToken),
        ]);

        return response()->json([
            'enabled' => $settings['whatsapp_api']['enabled'],
            'phone_number_id' => $settings['whatsapp_api']['phone_number_id'],
            'has_token' => !empty($encToken),
            'template_names' => $settings['whatsapp_api']['template_names'],
        ]);
    }

    /**
     * Paginated honest reminder send history (excludes simulated logs).
     */
    public function history(Request $request): JsonResponse
    {
        $gymId = CurrentGym::require();
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();

        $query = DB::table('reminder_sends as rs')
            ->leftJoin('members as m', 'm.id', '=', 'rs.member_id')
            ->leftJoin('users as u', 'u.id', '=', 'rs.sent_by_user_id')
            ->select([
                'rs.id', 'rs.member_id', 'rs.rule_key', 'rs.phone', 'rs.language',
                'rs.message', 'rs.channel', 'rs.status', 'rs.amount_due',
                'rs.opened_at', 'rs.confirmed_at', 'rs.created_at',
                DB::raw("COALESCE(NULLIF(TRIM(COALESCE(m.first_name,'') || ' ' || COALESCE(m.last_name,'')), ''), rs.phone) as member_name"),
                'u.name as sent_by_name',
            ])
            ->where('rs.gym_id', $gymId)
            ->where('rs.status', '!=', 'simulated')
            ->when($branchId, fn ($q) => $q->where(fn ($sub) => $sub->where('rs.branch_id', $branchId)->orWhereNull('rs.branch_id')))
            ->when($request->filled('status'), fn ($q) => $q->where('rs.status', $request->query('status')))
            ->orderByDesc('rs.id');

        $paginated = $query->paginate((int) $request->query('per_page', 25));

        return response()->json(['history' => $paginated]);
    }

    /**
     * Toggle `members.do_not_message` opt-out (`members.manage` only).
     */
    public function updateDoNotMessage(Request $request, int $id): JsonResponse
    {
        $gymId = CurrentGym::require();
        $member = Member::where('gym_id', $gymId)->findOrFail($id);

        $validated = $request->validate([
            'do_not_message' => ['required', 'boolean'],
        ]);

        $member->forceFill(['do_not_message' => (bool) $validated['do_not_message']])->save();

        AuditLog::record('member.do_not_message_updated', [
            'member_id' => $member->id,
            'do_not_message' => (bool) $member->do_not_message,
        ], $member->primary_branch_id);

        return response()->json([
            'id' => $member->id,
            'do_not_message' => (bool) $member->do_not_message,
        ]);
    }
}
