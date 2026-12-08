<?php

namespace App\Services;

use App\Jobs\SendWhatsAppTemplateJob;
use App\Models\ActionItem;
use App\Models\Gym;
use App\Models\WhatsAppTemplate;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ReminderService
{
    public const PRIORITY_ORDER = [
        'due_after' => 1,
        'due_today' => 2,
        'due_before' => 3,
        'plan_ended' => 4,
        'plan_ending' => 5,
        'winback' => 6,
        'absent' => 7,
        'new_member' => 8,
        'birthday' => 9,
        'manual' => 10,
    ];

    public const DEFAULT_RULES = [
        'due_before' => ['enabled' => true, 'days' => [1]],
        'due_today' => ['enabled' => true, 'days' => [0]],
        'due_after' => ['enabled' => true, 'days' => [3, 7]],
        'plan_ending' => ['enabled' => true, 'days' => [7, 3, 1]],
        'plan_ended' => ['enabled' => true, 'days' => [0]],
        'winback' => ['enabled' => true, 'days' => [3, 7, 15]],
        'absent' => ['enabled' => true, 'days' => [7]],
        'birthday' => ['enabled' => true, 'days' => [0]],
        'new_member' => ['enabled' => true, 'days' => [3]],
    ];

    /**
     * Ensure all 9 reminder rules exist for the gym cleanly on first read.
     */
    public function ensureDefaultRules(int $gymId): \Illuminate\Support\Collection
    {
        $existing = DB::table('reminder_rules')
            ->where('gym_id', $gymId)
            ->get()
            ->keyBy('rule_key');

        $missing = [];
        $now = now();
        foreach (self::DEFAULT_RULES as $key => $cfg) {
            if (!$existing->has($key)) {
                $missing[] = [
                    'gym_id' => $gymId,
                    'rule_key' => $key,
                    'enabled' => $cfg['enabled'],
                    'days' => json_encode($cfg['days']),
                    'quiet_start' => '09:00',
                    'quiet_end' => '20:00',
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        if (!empty($missing)) {
            DB::table('reminder_rules')->insertOrIgnore($missing);
            foreach ($missing as $m) {
                $existing->put($m['rule_key'], (object) $m);
            }
        }

        return $existing->map(function ($row) {
            return [
                'rule_key' => $row->rule_key,
                'enabled' => (bool) $row->enabled,
                'days' => is_string($row->days) ? (json_decode($row->days, true) ?: []) : (array) ($row->days ?? []),
                'quiet_start' => $row->quiet_start ?: '09:00',
                'quiet_end' => $row->quiet_end ?: '20:00',
            ];
        });
    }

    /**
     * Build today's prioritized reminder run (<= 8 queries, one item per member).
     *
     * $limit: return only the first N people (messages are built only for them); `remaining`
     * still counts everyone due. Null keeps the full list (the scheduled queue needs it).
     * $focusMemberId: put that member first when they are due.
     */
    public function buildRun(Gym $gym, ?int $branchId = null, ?CarbonInterface $asOf = null, ?int $limit = null, ?int $focusMemberId = null): array
    {
        $today = ($asOf ? Carbon::instance($asOf) : Carbon::now('Asia/Kolkata'))->startOfDay();
        $todayStr = $today->toDateString();
        $this->settingsCache = [];
        $todayStartUtc = $today->copy()->setTimezone(config('app.timezone', 'UTC'));
        $cutoff3Days = now()->subDays(3);

        // Q1: Reminder rules
        $rules = $this->ensureDefaultRules($gym->id);

        // Q2: Eligible members with member app language, last visit & invoice summary folded in (5 warm / 6 cold queries total)
        $members = DB::table('members')
            ->leftJoin('users as mu', function ($join) {
                $join->on('mu.member_id', '=', 'members.id')
                    ->where('mu.role', '=', 'member')
                    ->where('mu.is_active', '=', true);
            })
            ->select([
                'members.id', 'members.primary_branch_id', 'members.member_code', 'members.first_name', 'members.last_name',
                'members.phone', 'members.dob', 'members.joined_date', 'members.status', 'members.outstanding_balance',
                'members.photo_path', 'members.avatar_url', 'mu.language as app_language',
                DB::raw('(SELECT MAX(al.check_in_at) FROM attendance_logs al WHERE al.member_id = members.id AND al.user_id IS NULL) as last_visit'),
                DB::raw("(SELECT COALESCE(SUM(i.balance_due), 0) FROM invoices i WHERE i.gym_id = members.gym_id AND i.member_id = members.id AND i.deleted_at IS NULL AND i.status != 'cancelled' AND i.balance_due > 0) as open_invoice_due"),
                DB::raw("(SELECT MIN(i.due_date) FROM invoices i WHERE i.gym_id = members.gym_id AND i.member_id = members.id AND i.deleted_at IS NULL AND i.status != 'cancelled' AND i.balance_due > 0 AND i.due_date IS NOT NULL) as earliest_due_date"),
            ])
            ->where('members.gym_id', $gym->id)
            ->whereNull('members.deleted_at')
            ->where('members.do_not_message', false)
            ->where('members.status', '!=', 'frozen')
            ->whereNotNull('members.phone')
            ->when($branchId, fn ($q) => $q->where('members.primary_branch_id', $branchId))
            ->get()
            ->unique('id')
            ->values();

        if ($members->isEmpty()) {
            return [
                'total' => 0,
                'done_today' => 0,
                'remaining' => 0,
                'items' => [],
            ];
        }

        $gymLang = in_array($gym->settings['language'] ?? null, ['en', 'hi', 'mr'], true)
            ? $gym->settings['language']
            : 'en';

        // Q3: Memberships per member
        $membershipsByMember = DB::table('member_memberships')
            ->select('member_id', 'status', 'start_date', 'end_date')
            ->where('gym_id', $gym->id)
            ->orderByDesc('end_date')
            ->orderByDesc('id')
            ->get()
            ->groupBy('member_id');

        // Q7: Recent sends (3 days) + today's completed/skipped count
        $recentSends = DB::table('reminder_sends')
            ->select('member_id', 'status', 'created_at')
            ->where('gym_id', $gym->id)
            ->whereNotNull('member_id')
            ->where('created_at', '>=', $cutoff3Days)
            ->orderByDesc('id')
            ->get();

        $blockedMembers = [];
        $doneTodayCount = 0;

        foreach ($recentSends as $send) {
            $mid = (int) $send->member_id;
            $createdAt = Carbon::parse($send->created_at);
            $isToday = $createdAt->gte($todayStartUtc) || $createdAt->toDateString() === $todayStr;

            if ($isToday && in_array($send->status, ['confirmed', 'skipped', 'wrong_number', 'later', 'sent', 'delivered', 'read'], true)) {
                $doneTodayCount++;
            }

            if (in_array($send->status, ['opened', 'confirmed', 'sent', 'delivered', 'read', 'queued'], true)) {
                $blockedMembers[$mid] = true;
            } elseif ($isToday && in_array($send->status, ['skipped', 'wrong_number', 'later'], true)) {
                $blockedMembers[$mid] = true;
            }
        }

        // Q8: Gym custom templates (seedless fallback to WhatsAppService::defaultTemplates)
        $customTemplates = DB::table('whatsapp_templates')
            ->select('category', 'language', 'body_text')
            ->where('gym_id', $gym->id)
            ->whereIn('category', WhatsAppService::REMINDER_CATEGORIES)
            ->get()
            ->keyBy(fn ($row) => "{$row->category}:{$row->language}");

        $items = [];
        foreach ($members as $m) {
            $mid = (int) $m->id;
            if (isset($blockedMembers[$mid])) {
                continue;
            }

            $digits = preg_replace('/\D/', '', (string) $m->phone) ?? '';
            if (strlen($digits) < 10) {
                continue;
            }

            $memberSubs = $membershipsByMember->get($mid, collect());
            $latestSub = $memberSubs->first();
            if ($latestSub && $latestSub->status === 'frozen') {
                continue; // Frozen members skipped cleanly
            }

            $activeSub = $memberSubs->first(function ($s) use ($todayStr) {
                return $s->status === 'active'
                    && substr((string) $s->start_date, 0, 10) <= $todayStr
                    && substr((string) $s->end_date, 0, 10) >= $todayStr;
            });

            $hasFutureRenewal = $activeSub && $memberSubs->contains(function ($s) use ($activeSub) {
                return $s->status === 'active' && substr((string) $s->end_date, 0, 10) > substr((string) $activeSub->end_date, 0, 10);
            });

            $candidate = $this->pickHighestRuleForMember(
                $m,
                $rules,
                round((float) ($m->open_invoice_due ?? 0), 2),
                $m->earliest_due_date ?? null,
                $latestSub,
                $activeSub,
                (bool) $hasFutureRenewal,
                $m->last_visit ?? null,
                $today
            );

            if (!$candidate) {
                continue;
            }

            $lang = (string) ($m->app_language ?: $gymLang);
            if (!in_array($lang, ['en', 'hi', 'mr'], true)) {
                $lang = 'en';
            }

            // Keep only what ordering needs; the message is built later, for the page sent.
            $items[] = [
                'priority' => self::PRIORITY_ORDER[$candidate['rule_key']] ?? 99,
                'member_name' => trim("{$m->first_name} " . ($m->last_name ?? '')),
                'm' => $m,
                'candidate' => $candidate,
                'lang' => $lang,
                'digits' => $digits,
            ];
        }

        usort($items, fn ($a, $b) => $a['priority'] <=> $b['priority'] ?: strcmp($a['member_name'], $b['member_name']));

        $remaining = count($items);

        // A deep link can ask for one member first (e.g. "remind" from their profile).
        if ($focusMemberId) {
            $at = array_search($focusMemberId, array_map(fn ($i) => (int) $i['m']->id, $items), true);
            if ($at !== false && $at > 0) {
                array_unshift($items, ...array_splice($items, $at, 1));
            }
        }

        // Building messages is the costly part: do it only for the people being sent.
        $page = $limit !== null ? array_slice($items, 0, max(0, $limit)) : $items;

        return [
            'total' => $remaining + $doneTodayCount,
            'done_today' => $doneTodayCount,
            'remaining' => $remaining,
            'items' => array_map(fn ($i) => $this->runItem($gym, $customTemplates, $i, $todayStr), $page),
        ];
    }

    /** One finished run row: the message and WhatsApp template parameters for a chosen member. */
    private function runItem(Gym $gym, \Illuminate\Support\Collection $customTemplates, array $entry, string $todayStr): array
    {
        ['m' => $m, 'candidate' => $candidate, 'lang' => $lang, 'digits' => $digits] = $entry;

        $templateBody = $this->resolveTemplateBody($customTemplates, $candidate['rule_key'], $lang);
        $rendered = $this->renderMessage($gym, $templateBody, [
            'member_name' => trim((string) $m->first_name) ?: 'Member',
            'gym_name' => $gym->name,
            'amount' => $candidate['amount_due'] ? number_format((float) $candidate['amount_due'], 0, '.', ',') : '0',
            'due_date' => $candidate['due_date'] ?? $todayStr,
            'days_left' => (string) ($candidate['days_value'] ?? 0),
            'expiry_date' => $candidate['expiry_date'] ?? $todayStr,
            'member_code' => (string) $m->member_code,
        ], (float) ($candidate['amount_due'] ?? 0), $lang);

        return [
            'member_id' => (int) $m->id,
            'branch_id' => $m->primary_branch_id ? (int) $m->primary_branch_id : null,
            'member_code' => $m->member_code,
            'member_name' => $entry['member_name'],
            'first_name' => $m->first_name,
            'phone' => substr($digits, -10),
            'language' => $lang,
            'photo_url' => !empty($m->photo_path) ? Storage::disk('public')->url($m->photo_path) : ($m->avatar_url ?: null),
            'rule_key' => $candidate['rule_key'],
            'priority' => $entry['priority'],
            'reason' => $candidate['reason'],
            'reason_days' => $candidate['days_value'] ?? 0,
            'amount_due' => $candidate['amount_due'],
            'due_date' => $candidate['due_date'] ?? null,
            'expiry_date' => $candidate['expiry_date'] ?? null,
            'message' => $rendered,
            'template_params' => $this->templateParametersForRule($gym, $candidate, $m, $rendered),
        ];
    }

    protected function pickHighestRuleForMember(
        object $member,
        \Illuminate\Support\Collection $rules,
        float $totalDue,
        ?string $earliestDueDate,
        ?object $latestSub,
        ?object $activeSub,
        bool $hasFutureRenewal,
        ?string $lastVisit,
        Carbon $today
    ): ?array {
        $todayStr = $today->toDateString();

        // 1. Fee due rules (due_after > due_today > due_before)
        if ($totalDue > 0) {
            $dueCarbon = $earliestDueDate ? $this->dayAt(substr((string) $earliestDueDate, 0, 10)) : null;
            if ($dueCarbon) {
                $diff = $this->daysBetween($today, $dueCarbon); // <0 past due, 0 today, >0 future
                if ($diff < 0 && ($rules['due_after']['enabled'] ?? false)) {
                    $daysPast = abs($diff);
                    $ruleDays = $rules['due_after']['days'] ?: [3, 7];
                    if ($daysPast >= min($ruleDays)) {
                        return [
                            'rule_key' => 'due_after',
                            'amount_due' => $totalDue,
                            'due_date' => $this->dayLabel($dueCarbon),
                            'days_value' => $daysPast,
                            'reason' => ['key' => 'due_after', 'amount' => $totalDue, 'days' => $daysPast],
                        ];
                    }
                }
                if ($diff === 0 && ($rules['due_today']['enabled'] ?? false)) {
                    return [
                        'rule_key' => 'due_today',
                        'amount_due' => $totalDue,
                        'due_date' => $this->dayLabel($dueCarbon),
                        'days_value' => 0,
                        'reason' => ['key' => 'due_today', 'amount' => $totalDue, 'days' => 0],
                    ];
                }
                if ($diff > 0 && ($rules['due_before']['enabled'] ?? false)) {
                    $ruleDays = $rules['due_before']['days'] ?: [1];
                    if (in_array($diff, $ruleDays, true)) {
                        return [
                            'rule_key' => 'due_before',
                            'amount_due' => $totalDue,
                            'due_date' => $this->dayLabel($dueCarbon),
                            'days_value' => $diff,
                            'reason' => ['key' => 'due_before', 'amount' => $totalDue, 'days' => $diff],
                        ];
                    }
                }
            } elseif ($rules['due_after']['enabled'] ?? false) {
                return [
                    'rule_key' => 'due_after',
                    'amount_due' => $totalDue,
                    'due_date' => $today->format('d M Y'),
                    'days_value' => 1,
                    'reason' => ['key' => 'due_after', 'amount' => $totalDue, 'days' => 1],
                ];
            }
        }

        // 2. Plan ended today
        if ($activeSub && !$hasFutureRenewal) {
            $endCarbon = $this->dayAt(substr((string) $activeSub->end_date, 0, 10));
            $daysLeft = $this->daysBetween($today, $endCarbon);

            if ($daysLeft === 0 && ($rules['plan_ended']['enabled'] ?? false)) {
                return [
                    'rule_key' => 'plan_ended',
                    'amount_due' => null,
                    'expiry_date' => $this->dayLabel($endCarbon),
                    'days_value' => 0,
                    'reason' => ['key' => 'plan_ended', 'days' => 0],
                ];
            }

            if ($daysLeft > 0 && ($rules['plan_ending']['enabled'] ?? false)) {
                $ruleDays = $rules['plan_ending']['days'] ?: [7, 3, 1];
                if (in_array($daysLeft, $ruleDays, true)) {
                    return [
                        'rule_key' => 'plan_ending',
                        'amount_due' => null,
                        'expiry_date' => $this->dayLabel($endCarbon),
                        'days_value' => $daysLeft,
                        'reason' => ['key' => 'plan_ending', 'days' => $daysLeft],
                    ];
                }
            }
        }

        // 3. Winback (expired recently and no active pass)
        if (!$activeSub && $latestSub && $latestSub->end_date && ($rules['winback']['enabled'] ?? false)) {
            $endCarbon = $this->dayAt(substr((string) $latestSub->end_date, 0, 10));
            $daysPast = $this->daysBetween($today, $endCarbon);
            if ($daysPast < 0) {
                $ruleDays = $rules['winback']['days'] ?: [3, 7, 15];
                if (in_array(abs($daysPast), $ruleDays, true)) {
                    return [
                        'rule_key' => 'winback',
                        'amount_due' => null,
                        'expiry_date' => $this->dayLabel($endCarbon),
                        'days_value' => abs($daysPast),
                        'reason' => ['key' => 'winback', 'days' => abs($daysPast)],
                    ];
                }
            }
        }

        // 4. Absent (active members with >= N days without check-in)
        if ($activeSub && ($rules['absent']['enabled'] ?? false)) {
            $ruleDays = $rules['absent']['days'] ?: [7];
            $absentThreshold = max(1, (int) min($ruleDays));
            $refStr = $lastVisit ? substr((string) $lastVisit, 0, 10) : ($member->joined_date ? substr((string) $member->joined_date, 0, 10) : null);
            if ($refStr) {
                $refDate = $this->dayAt($refStr);
                $daysAbsent = $this->daysBetween($refDate, $today);
                if ($daysAbsent >= $absentThreshold) {
                    return [
                        'rule_key' => 'absent',
                        'amount_due' => null,
                        'days_value' => $daysAbsent,
                        'reason' => ['key' => 'absent', 'days' => $daysAbsent],
                    ];
                }
            }
        }

        // 5. New member check-in (e.g. day 3)
        if ($member->joined_date && ($rules['new_member']['enabled'] ?? false)) {
            $joined = $this->dayAt(substr((string) $member->joined_date, 0, 10));
            $daysSince = $this->daysBetween($joined, $today);
            $ruleDays = $rules['new_member']['days'] ?: [3];
            if ($daysSince > 0 && in_array($daysSince, $ruleDays, true)) {
                return [
                    'rule_key' => 'new_member',
                    'amount_due' => null,
                    'days_value' => $daysSince,
                    'reason' => ['key' => 'new_member', 'days' => $daysSince],
                ];
            }
        }

        // 6. Birthday today
        if ($member->dob && ($rules['birthday']['enabled'] ?? false)) {
            $dobMd = substr((string) $member->dob, 5, 5);
            if ($dobMd === substr($todayStr, 5, 5)) {
                return [
                    'rule_key' => 'birthday',
                    'amount_due' => null,
                    'days_value' => 0,
                    'reason' => ['key' => 'birthday', 'days' => 0],
                ];
            }
        }

        return null;
    }

    public function resolveTemplateBody(\Illuminate\Support\Collection $customTemplates, string $ruleKey, string $lang): string
    {
        $row = $customTemplates->get("{$ruleKey}:{$lang}");
        if ($row && trim((string) $row->body_text) !== '') {
            return (string) $row->body_text;
        }
        $defaults = $this->defaultTemplates[$lang] ??= WhatsAppService::defaultTemplates($lang);
        return $defaults[$ruleKey]['body'] ?? ($this->defaultTemplates['en'] ??= WhatsAppService::defaultTemplates('en'))[$ruleKey]['body'] ?? 'Hello {member_name}';
    }

    public function renderMessage(Gym $gym, string $templateBody, array $vars, float $amountDue, string $lang): string
    {
        $payLine = $this->buildUpiPayLine($gym, $amountDue, $vars['member_code'] ?? '', $lang);
        $vars['pay_link'] = $payLine;

        $body = $templateBody;
        foreach ($vars as $k => $v) {
            $body = str_replace("{{$k}}", (string) $v, $body);
        }

        return trim(preg_replace("/[ \t]+\n|\n{3,}| {2,}/", ' ', $body) ?? $body);
    }

    public function buildUpiPayLine(Gym $gym, float $amount, string $memberCode, string $lang): string
    {
        $settings = $this->gymSettings($gym);
        $pa = trim((string) ($settings['upi_id'] ?? ''));
        if ($pa === '' || $amount <= 0) {
            return '';
        }

        $pn = trim((string) ($settings['upi_payee_name'] ?? $gym->name ?? 'Gym')) ?: 'Gym';
        $pn = mb_substr($pn, 0, 50);
        $am = number_format(max(0, $amount), 2, '.', '');
        $tn = mb_substr('Fee ' . ($memberCode ?: 'Gym'), 0, 40);

        $upiUrl = 'upi://pay?pa=' . rawurlencode($pa)
            . '&pn=' . rawurlencode($pn)
            . '&am=' . rawurlencode($am)
            . '&cu=INR'
            . '&tn=' . rawurlencode($tn);

        $suffix = match ($lang) {
            'mr' => 'किंवा डेस्कवर भरा.',
            'hi' => 'या डेस्क पर भरें।',
            default => 'or pay at the desk.',
        };

        return "{$upiUrl} {$suffix}";
    }

    protected function templateParametersForRule(Gym $gym, array $candidate, object $member, string $rendered): array
    {
        $name = trim((string) $member->first_name) ?: 'Member';
        return match ($candidate['rule_key']) {
            'due_before', 'due_today', 'due_after' => [
                $name,
                $gym->name,
                '₹' . number_format((float) ($candidate['amount_due'] ?? 0), 0, '.', ','),
                $candidate['due_date'] ?? '',
            ],
            'plan_ending' => [$name, $gym->name, (string) ($candidate['days_value'] ?? 0), $candidate['expiry_date'] ?? ''],
            'plan_ended' => [$name, $gym->name, $candidate['expiry_date'] ?? ''],
            'absent' => [$name, $gym->name, (string) ($candidate['days_value'] ?? 0)],
            default => [$name, $gym->name],
        };
    }

    /**
     * Record a "wrong number" follow-up item cleanly.
     */
    public function createFixPhoneActionItem(int $gymId, ?int $branchId, int $memberId, string $memberName, ?string $phone): ActionItem
    {
        $existing = ActionItem::where('gym_id', $gymId)
            ->where('type', 'fix_phone_number')
            ->where('reference_type', 'member')
            ->where('reference_id', $memberId)
            ->whereIn('status', ['pending', 'in_progress'])
            ->first();

        if ($existing) {
            return $existing;
        }

        return ActionItem::create([
            'gym_id' => $gymId,
            'branch_id' => $branchId,
            'type' => 'fix_phone_number',
            'severity' => 'warning',
            'title' => "Fix phone number: {$memberName}",
            'description' => 'Staff flagged this phone number during WhatsApp reminder run.',
            'reference_type' => 'member',
            'reference_id' => $memberId,
            'metadata' => ['member_name' => $memberName, 'phone' => $phone],
            'status' => 'pending',
            'due_date' => now('Asia/Kolkata')->toDateString(),
        ]);
    }

    /**
     * Sum of payments this month by members who had a confirmed/sent/delivered/read reminder in the 7 days before the payment.
     */
    public function attributedRevenue7d(int $gymId, ?int $branchId = null): float
    {
        $monthStart = now('Asia/Kolkata')->startOfMonth()->toDateString();
        $monthEnd = now('Asia/Kolkata')->endOfMonth()->toDateString();

        $payments = DB::table('payments')
            ->select('member_id', 'amount', 'payment_date', 'created_at')
            ->where('gym_id', $gymId)
            ->where('status', 'completed')
            ->where('type', '!=', 'refund')
            ->whereNotNull('member_id')
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->whereOnDate('payment_date', '>=', $monthStart)
            ->whereOnDate('payment_date', '<=', $monthEnd)
            ->get();

        if ($payments->isEmpty()) {
            return 0.0;
        }

        $memberIds = $payments->pluck('member_id')->unique()->values()->all();
        $sends = DB::table('reminder_sends')
            ->select('member_id', 'confirmed_at', 'opened_at', 'created_at')
            ->where('gym_id', $gymId)
            ->whereIn('member_id', $memberIds)
            ->whereIn('status', ['confirmed', 'sent', 'delivered', 'read'])
            ->get()
            ->groupBy('member_id');

        $total = 0.0;
        foreach ($payments as $p) {
            $memberSends = $sends->get((int) $p->member_id);
            if (!$memberSends || $memberSends->isEmpty()) {
                continue;
            }
            $payDate = Carbon::parse($p->payment_date ?? $p->created_at)->endOfDay();
            $windowStart = Carbon::parse($p->payment_date ?? $p->created_at)->subDays(7)->startOfDay();

            $qualified = $memberSends->contains(function ($s) use ($windowStart, $payDate) {
                $ts = Carbon::parse($s->confirmed_at ?? $s->opened_at ?? $s->created_at);
                return $ts->between($windowStart, $payDate);
            });

            if ($qualified) {
                $total += (float) $p->amount;
            }
        }

        return round($total, 2);
    }

    /**
     * Queue reminders for API-enabled gyms inside quiet hours, or warm count cache for manual-mode gyms.
     */
    public function queueForGym(Gym $gym, ?CarbonInterface $nowIst = null): array
    {
        $ist = $nowIst ? Carbon::instance($nowIst) : Carbon::now('Asia/Kolkata');
        $run = $this->buildRun($gym, null, $ist);
        $creds = WhatsAppService::resolveApiCredentials($gym);

        if (!$creds['configured']) {
            Cache::put("reminder_run_count:{$gym->id}", count($run['items']), now()->addMinutes(15));
            return ['mode' => 'link', 'queued' => 0, 'cached_count' => count($run['items'])];
        }

        $rules = $this->ensureDefaultRules($gym->id);
        $firstRule = $rules->first();
        $quietStart = $firstRule['quiet_start'] ?? '09:00';
        $quietEnd = $firstRule['quiet_end'] ?? '20:00';
        $hhmm = $ist->format('H:i');

        if ($hhmm < $quietStart || $hhmm >= $quietEnd) {
            return ['mode' => 'api', 'queued' => 0, 'reason' => 'quiet_hours'];
        }

        $queued = 0;
        $todayStr = $ist->toDateString();
        $templateMap = $creds['template_names'] ?? [];

        foreach ($run['items'] as $idx => $item) {
            $templateName = trim((string) ($templateMap[$item['rule_key']] ?? ''));
            if ($templateName === '') {
                continue;
            }

            // Deduplicate if already queued today for same member & rule
            $exists = DB::table('reminder_sends')
                ->where('gym_id', $gym->id)
                ->where('member_id', $item['member_id'])
                ->where('rule_key', $item['rule_key'])
                ->whereOnDate('created_at', $todayStr)
                ->whereIn('status', ['queued', 'sent', 'delivered', 'read'])
                ->exists();

            if ($exists) {
                continue;
            }

            $sendId = DB::table('reminder_sends')->insertGetId([
                'gym_id' => $gym->id,
                'branch_id' => $item['branch_id'],
                'member_id' => $item['member_id'],
                'rule_key' => $item['rule_key'],
                'phone' => $item['phone'],
                'language' => $item['language'],
                'message' => $item['message'],
                'channel' => 'api',
                'status' => 'queued',
                'amount_due' => $item['amount_due'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // Pace 20 msgs/min across queue
            $delaySeconds = (int) floor($idx / 20) * 60;
            $job = new SendWhatsAppTemplateJob($gym->id, $sendId, $templateName, $item['template_params']);
            if ($delaySeconds > 0 && config('queue.default') !== 'sync') {
                dispatch($job)->delay(now()->addSeconds($delaySeconds));
            } else {
                dispatch($job);
            }
            $queued++;
        }

        return ['mode' => 'api', 'queued' => $queued];
    }

    /** Per-run caches: the same few dates, settings and templates repeat for every member. */
    private array $dayCache = [];
    private array $labelCache = [];
    private array $settingsCache = [];
    private array $defaultTemplates = [];

    private function dayAt(string $ymd): Carbon
    {
        return $this->dayCache[$ymd] ??= Carbon::parse($ymd)->startOfDay();
    }

    /**
     * Whole days from $from to $to (negative when $to is earlier). Both are start-of-day, so the
     * timestamp gap is a whole number of days (rounding absorbs any timezone/DST hour). Same result
     * as round(diffInDays()), which is slow over thousands of members and returns floats in Carbon 3.
     */
    private function daysBetween(Carbon $from, Carbon $to): int
    {
        return (int) round(($to->getTimestamp() - $from->getTimestamp()) / 86400);
    }

    private function dayLabel(Carbon $day): string
    {
        return $this->labelCache[$day->toDateString()] ??= $day->format('d M Y');
    }

    private function gymSettings(Gym $gym): array
    {
        return $this->settingsCache[$gym->id . ':' . spl_object_id($gym)] ??= ($gym->settings ?? []);
    }
}
