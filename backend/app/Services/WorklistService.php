<?php

namespace App\Services;

use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\Gym;
use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberMembership;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class WorklistService
{
    public const MANAGED_TYPES = [
        'expiring_membership',
        'expired_membership',
        'absent_member',
        'dues_overdue',
        'birthday_today',
        'lead_followup',
    ];

    /**
     * Build today's idempotent action-center worklist for a single gym and
     * auto-close any previously generated pending items whose trigger cleared.
     *
     * @return array{created: int, resolved: int, active_by_type: array<string, int>}
     */
    public function build(Gym $gym, ?CarbonInterface $asOf = null): array
    {
        $now = $asOf ? Carbon::instance($asOf) : now();
        $today = $now->toDateString();

        $results = [
            'expiring_membership' => $this->syncExpiringMemberships($gym, $now, $today),
            'expired_membership' => $this->syncExpiredMemberships($gym, $now, $today),
            'absent_member' => $this->syncAbsentMembers($gym, $now, $today),
            'dues_overdue' => $this->syncOverdueDues($gym, $now, $today),
            'birthday_today' => $this->syncBirthdaysToday($gym, $now, $today),
            'lead_followup' => $this->syncLeadFollowups($gym, $now, $today),
        ];

        $created = 0;
        $resolved = 0;
        $activeByType = [];

        foreach ($results as $type => $counts) {
            $created += $counts['created'];
            $resolved += $counts['resolved'];
            $activeByType[$type] = $counts['active'];
        }

        return [
            'created' => $created,
            'resolved' => $resolved,
            'active_by_type' => $activeByType,
        ];
    }

    protected function syncExpiringMemberships(Gym $gym, Carbon $now, string $today): array
    {
        $sevenDaysLater = $now->copy()->addDays(7)->toDateString();

        $candidates = MemberMembership::with(['member', 'plan'])
            ->where('gym_id', $gym->id)
            ->where('status', 'active')
            ->whereOnDate('start_date', '<=', $today)
            ->whereOnDate('end_date', '>=', $today)
            ->whereOnDate('end_date', '<=', $sevenDaysLater)
            ->get();

        $memberIds = $candidates->pluck('member_id')->unique()->all();
        $renewedByMember = [];

        if ($memberIds !== []) {
            $futureOrLonger = MemberMembership::where('gym_id', $gym->id)
                ->whereIn('member_id', $memberIds)
                ->whereIn('status', ['active', 'frozen'])
                ->get(['id', 'member_id', 'end_date']);

            foreach ($candidates as $mm) {
                $hasRenewal = $futureOrLonger->contains(function ($other) use ($mm) {
                    return $other->member_id === $mm->member_id
                        && $other->id !== $mm->id
                        && $other->end_date
                        && $mm->end_date
                        && $other->end_date->toDateString() > $mm->end_date->toDateString();
                });
                if ($hasRenewal) {
                    $renewedByMember[$mm->id] = true;
                }
            }
        }

        $eligibleIds = [];
        $created = 0;

        foreach ($candidates as $mm) {
            if (!$mm->member || $mm->member->status === 'inactive') {
                continue;
            }
            if (isset($renewedByMember[$mm->id])) {
                continue;
            }

            $eligibleIds[] = $mm->id;
            $endDateStr = $mm->end_date->toDateString();

            $item = ActionItem::firstOrCreate(
                [
                    'gym_id' => $gym->id,
                    'type' => 'expiring_membership',
                    'reference_type' => 'member_membership',
                    'reference_id' => $mm->id,
                    'status' => 'pending',
                ],
                [
                    'branch_id' => $mm->member->primary_branch_id ?? $mm->branch_id,
                    'severity' => 'warning',
                    'title' => "{$mm->member->full_name} — plan ends {$endDateStr}",
                    'description' => "Plan: {$mm->plan?->name}. Call member to renew before expiry.",
                    'due_date' => $endDateStr,
                    'metadata' => [
                        'member_id' => $mm->member->id,
                        'phone' => $mm->member->phone,
                        'end_date' => $endDateStr,
                        'plan_name' => $mm->plan?->name,
                    ],
                ]
            );

            if ($item->wasRecentlyCreated) {
                $created++;
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'expiring_membership',
            $eligibleIds,
            'Auto-closed: Membership renewed or no longer expiring',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    protected function syncExpiredMemberships(Gym $gym, Carbon $now, string $today): array
    {
        $thirtyDaysAgo = $now->copy()->subDays(30)->toDateString();

        $expiredRows = MemberMembership::with(['member', 'plan'])
            ->where('gym_id', $gym->id)
            ->whereIn('status', ['expired', 'active'])
            ->whereOnDate('end_date', '>=', $thirtyDaysAgo)
            ->whereOnDate('end_date', '<', $today)
            ->orderByDesc('end_date')
            ->get();

        $memberIds = $expiredRows->pluck('member_id')->unique()->all();
        $activeOrFutureMemberIds = [];

        if ($memberIds !== []) {
            $activeOrFutureMemberIds = MemberMembership::where('gym_id', $gym->id)
                ->whereIn('member_id', $memberIds)
                ->whereIn('status', ['active', 'frozen'])
                ->whereOnDate('end_date', '>=', $today)
                ->pluck('member_id')
                ->flip()
                ->all();
        }

        $seenMembers = [];
        $eligibleIds = [];
        $created = 0;

        foreach ($expiredRows as $mm) {
            if (!$mm->member || $mm->member->status === 'inactive') {
                continue;
            }
            if (isset($activeOrFutureMemberIds[$mm->member_id]) || isset($seenMembers[$mm->member_id])) {
                continue;
            }

            $seenMembers[$mm->member_id] = true;
            $eligibleIds[] = $mm->id;

            $endDateStr = $mm->end_date->toDateString();
            $daysSinceExpiry = (int) $mm->end_date->copy()->startOfDay()->diffInDays($now->copy()->startOfDay());
            $severity = $daysSinceExpiry <= 7 ? 'critical' : 'warning';

            $item = ActionItem::firstOrCreate(
                [
                    'gym_id' => $gym->id,
                    'type' => 'expired_membership',
                    'reference_type' => 'member_membership',
                    'reference_id' => $mm->id,
                    'status' => 'pending',
                ],
                [
                    'branch_id' => $mm->member->primary_branch_id ?? $mm->branch_id,
                    'severity' => $severity,
                    'title' => "{$mm->member->full_name} — expired on {$endDateStr}",
                    'description' => "Membership expired {$daysSinceExpiry} day(s) ago. Follow up for win-back renewal.",
                    'due_date' => $today,
                    'metadata' => [
                        'member_id' => $mm->member->id,
                        'phone' => $mm->member->phone,
                        'end_date' => $endDateStr,
                        'days_expired' => $daysSinceExpiry,
                    ],
                ]
            );

            if ($item->wasRecentlyCreated) {
                $created++;
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'expired_membership',
            $eligibleIds,
            'Auto-closed: Member renewed or left expiry window',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    protected function syncAbsentMembers(Gym $gym, Carbon $now, string $today): array
    {
        $cutoffDate = $now->copy()->subDays(7)->toDateString();

        $validMemberIds = MemberMembership::where('gym_id', $gym->id)
            ->where('status', 'active')
            ->whereOnDate('start_date', '<=', $today)
            ->whereOnDate('end_date', '>=', $today)
            ->pluck('member_id')
            ->unique()
            ->all();

        $eligibleIds = [];
        $created = 0;

        if ($validMemberIds !== []) {
            $members = Member::where('gym_id', $gym->id)
                ->whereIn('id', $validMemberIds)
                ->where('status', '!=', 'inactive')
                ->get();

            $lastCheckIns = AttendanceLog::where('gym_id', $gym->id)
                ->whereIn('member_id', $validMemberIds)
                ->selectRaw('member_id, MAX(check_in_at) as last_check_in')
                ->groupBy('member_id')
                ->pluck('last_check_in', 'member_id');

            foreach ($members as $member) {
                $lastCheckInRaw = $lastCheckIns->get($member->id);

                if ($lastCheckInRaw) {
                    $lastDate = Carbon::parse($lastCheckInRaw)->toDateString();
                    $isAbsent = $lastDate <= $cutoffDate;
                } else {
                    $joined = $member->joined_date?->toDateString() ?? $member->created_at?->toDateString() ?? $today;
                    $lastDate = null;
                    $isAbsent = $joined <= $cutoffDate;
                }

                if (!$isAbsent) {
                    continue;
                }

                $eligibleIds[] = $member->id;

                $item = ActionItem::firstOrCreate(
                    [
                        'gym_id' => $gym->id,
                        'type' => 'absent_member',
                        'reference_type' => 'member',
                        'reference_id' => $member->id,
                        'status' => 'pending',
                    ],
                    [
                        'branch_id' => $member->primary_branch_id,
                        'severity' => 'warning',
                        'title' => "{$member->full_name} — absent 7+ days",
                        'description' => $lastDate
                            ? "Last visit on {$lastDate}. Call member to check in and keep routine active."
                            : 'No visits recorded since joining 7+ days ago. Call member to welcome back.',
                        'due_date' => $today,
                        'metadata' => [
                            'member_id' => $member->id,
                            'phone' => $member->phone,
                            'last_check_in' => $lastDate,
                        ],
                    ]
                );

                if ($item->wasRecentlyCreated) {
                    $created++;
                }
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'absent_member',
            $eligibleIds,
            'Auto-closed: Member checked in or no longer active',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    protected function syncOverdueDues(Gym $gym, Carbon $now, string $today): array
    {
        $overdueInvoices = Invoice::with('member')
            ->where('gym_id', $gym->id)
            ->where('balance_due', '>', 0)
            ->where('status', '!=', 'cancelled')
            ->whereOnDate('due_date', '<', $today)
            ->get();

        $eligibleIds = [];
        $created = 0;

        foreach ($overdueInvoices as $inv) {
            if (!$inv->member) {
                continue;
            }

            $eligibleIds[] = $inv->id;
            $dueStr = $inv->due_date->toDateString();
            $amountStr = number_format((float) $inv->balance_due, 2, '.', '');

            $item = ActionItem::firstOrCreate(
                [
                    'gym_id' => $gym->id,
                    'type' => 'dues_overdue',
                    'reference_type' => 'invoice',
                    'reference_id' => $inv->id,
                    'status' => 'pending',
                ],
                [
                    'branch_id' => $inv->member->primary_branch_id ?? $inv->branch_id,
                    'severity' => 'critical',
                    'title' => "{$inv->member->full_name} — ₹{$amountStr} overdue (due {$dueStr})",
                    'description' => "Invoice {$inv->invoice_number} has pending dues of ₹{$amountStr}.",
                    'due_date' => $dueStr,
                    'metadata' => [
                        'member_id' => $inv->member->id,
                        'phone' => $inv->member->phone,
                        'amount' => (float) $inv->balance_due,
                        'due_date' => $dueStr,
                        'invoice_number' => $inv->invoice_number,
                    ],
                ]
            );

            if ($item->wasRecentlyCreated) {
                $created++;
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'dues_overdue',
            $eligibleIds,
            'Auto-closed: Pending dues settled or cancelled',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    protected function syncBirthdaysToday(Gym $gym, Carbon $now, string $today): array
    {
        $todayMd = $now->format('m-d');

        $birthdayMembers = Member::where('gym_id', $gym->id)
            ->where('status', 'active')
            ->whereNotNull('dob')
            ->get()
            ->filter(fn (Member $m) => $m->dob && $m->dob->format('m-d') === $todayMd);

        $eligibleIds = [];
        $created = 0;

        foreach ($birthdayMembers as $member) {
            $eligibleIds[] = $member->id;

            $item = ActionItem::firstOrCreate(
                [
                    'gym_id' => $gym->id,
                    'type' => 'birthday_today',
                    'reference_type' => 'member',
                    'reference_id' => $member->id,
                    'status' => 'pending',
                ],
                [
                    'branch_id' => $member->primary_branch_id,
                    'severity' => 'info',
                    'title' => "Birthday today: {$member->full_name}",
                    'description' => 'Send birthday wishes or offer a complimentary guest pass.',
                    'due_date' => $today,
                    'metadata' => [
                        'member_id' => $member->id,
                        'phone' => $member->phone,
                        'dob' => $member->dob?->toDateString(),
                    ],
                ]
            );

            if ($item->wasRecentlyCreated) {
                $created++;
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'birthday_today',
            $eligibleIds,
            'Auto-closed: Birthday window passed',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    protected function syncLeadFollowups(Gym $gym, Carbon $now, string $today): array
    {
        $twentyFourHoursAgo = $now->copy()->subHours(24);

        $leads = Lead::where('gym_id', $gym->id)
            ->whereNotIn('status', ['converted', 'lost'])
            ->where(function ($q) use ($today, $twentyFourHoursAgo) {
                $q->whereOnDate('followup_date', '<=', $today)
                    ->orWhere(function ($q2) use ($twentyFourHoursAgo) {
                        $q2->where('status', 'new')
                            ->where('created_at', '<=', $twentyFourHoursAgo);
                    });
            })
            ->get();

        $eligibleIds = [];
        $created = 0;

        foreach ($leads as $lead) {
            $eligibleIds[] = $lead->id;
            $followupStr = $lead->followup_date?->toDateString() ?? $today;

            $item = ActionItem::firstOrCreate(
                [
                    'gym_id' => $gym->id,
                    'type' => 'lead_followup',
                    'reference_type' => 'lead',
                    'reference_id' => $lead->id,
                    'status' => 'pending',
                ],
                [
                    'branch_id' => $lead->branch_id,
                    'severity' => 'warning',
                    'title' => "Follow up lead: {$lead->name} ({$followupStr})",
                    'description' => "Lead status: {$lead->status}. Call {$lead->phone} to book a visit or trial.",
                    'due_date' => $today,
                    'metadata' => [
                        'lead_id' => $lead->id,
                        'phone' => $lead->phone,
                        'status' => $lead->status,
                        'followup_date' => $lead->followup_date?->toDateString(),
                    ],
                ]
            );

            if ($item->wasRecentlyCreated) {
                $created++;
            }
        }

        $resolved = $this->autoCloseMissing(
            $gym->id,
            'lead_followup',
            $eligibleIds,
            'Auto-closed: Lead converted, closed, or rescheduled',
            $now
        );

        return ['created' => $created, 'resolved' => $resolved, 'active' => count($eligibleIds)];
    }

    /**
     * Resolve pending items of one WorklistService-managed type that are no longer active.
     *
     * @param  list<int>  $activeReferenceIds
     */
    protected function autoCloseMissing(
        int $gymId,
        string $type,
        array $activeReferenceIds,
        string $note,
        Carbon $now
    ): int {
        $query = ActionItem::where('gym_id', $gymId)
            ->where('type', $type)
            ->where('status', 'pending');

        if ($activeReferenceIds !== []) {
            $query->whereNotIn('reference_id', $activeReferenceIds);
        }

        return $query->update([
            'status' => 'resolved',
            'resolved_at' => $now,
            'resolution_notes' => $note,
        ]);
    }
}
