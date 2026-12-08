<?php

namespace App\Models;

use App\Models\Concerns\BelongsToGym;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class MemberMembership extends Model
{
    use HasFactory, BelongsToGym;

    protected $fillable = [
        'gym_id',
        'branch_id',
        'member_id',
        'client_uuid',
        'membership_plan_id',
        'assigned_trainer_id',
        'start_date',
        'end_date',
        'status',
        'category',
        'total_price',
        'discount_amount',
        'final_price',
        'price_paid',
        'balance_due',
        'total_pt_sessions',
        'completed_pt_sessions',
        'freeze_start_date',
        'freeze_end_date',
        'freeze_days_used',
        'freeze_reason',
        'extended_days',
        'extension_reason',
        'cancelled_at',
        'cancellation_reason',
        'refund_amount',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'freeze_start_date' => 'date',
            'freeze_end_date' => 'date',
            'total_price' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'final_price' => 'decimal:2',
            'price_paid' => 'decimal:2',
            'balance_due' => 'decimal:2',
            'refund_amount' => 'decimal:2',
            'total_pt_sessions' => 'integer',
            'completed_pt_sessions' => 'integer',
            'freeze_days_used' => 'integer',
            'extended_days' => 'integer',
            'cancelled_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(MembershipPlan::class, 'membership_plan_id');
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_trainer_id');
    }

    public function freezes(): HasMany
    {
        return $this->hasMany(MemberMembershipFreeze::class);
    }

    public function ptSessions(): HasMany
    {
        return $this->hasMany(PtSession::class);
    }

    public function invoice(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Invoice::class, 'member_membership_id');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'member_membership_id');
    }

    /**
     * Memberships (active or frozen) whose date range covers the given date.
     */
    public function scopeCoveringDate(Builder $query, ?CarbonInterface $date = null): Builder
    {
        $day = ($date ? $date->copy() : now())->toDateString();

        return $query
            ->whereIn('status', ['active', 'frozen'])
            ->whereOnDate('start_date', '<=', $day)
            ->whereOnDate('end_date', '>=', $day);
    }

    /**
     * Whether this membership is active and valid on the given date (inclusive).
     */
    public function isValidOn(?CarbonInterface $date = null): bool
    {
        if ($this->status !== 'active' || !$this->start_date || !$this->end_date) {
            return false;
        }

        $day = ($date ? $date->copy() : now())->toDateString();

        return $this->start_date->toDateString() <= $day
            && $this->end_date->toDateString() >= $day;
    }

    /**
     * Whole days remaining until end_date (0 on the last valid day, never negative).
     */
    public function daysLeft(?CarbonInterface $date = null): int
    {
        if (!$this->end_date) {
            return 0;
        }

        $day = ($date ? $date->copy() : now())->startOfDay();
        $end = $this->end_date->copy()->startOfDay();

        return max(0, (int) $day->diffInDays($end, false));
    }

    /**
     * Inclusive end date for a plan starting on $start lasting $durationDays days.
     */
    public static function endDateFor(CarbonInterface $start, int $durationDays): Carbon
    {
        return Carbon::instance($start)->startOfDay()->addDays(max(0, $durationDays - 1));
    }

    /**
     * End an active freeze cleanly, extending end_date by the capped elapsed days
     * and closing the open MemberMembershipFreeze record.
     *
     * @return array{frozen_days: int, new_end_date: string, membership: self}
     */
    public function endFreeze(?CarbonInterface $on = null, ?User $by = null): array
    {
        return DB::transaction(function () use ($on, $by) {
            /** @var self $locked */
            $locked = self::where('id', $this->id)->lockForUpdate()->firstOrFail();
            $locked->loadMissing(['plan', 'member']);

            if ($locked->status !== 'frozen') {
                throw new \RuntimeException('Membership is not currently frozen.');
            }

            $effectiveDay = ($on ? Carbon::instance($on) : now())->startOfDay();
            $freezeStart = $locked->freeze_start_date
                ? $locked->freeze_start_date->copy()->startOfDay()
                : $effectiveDay->copy();

            $elapsedDays = max(1, (int) $freezeStart->diffInDays($effectiveDay, false));
            $maxAllowed = ($locked->plan?->max_freeze_days ?: 60);
            $remainingAllowance = max(0, $maxAllowed - (int) $locked->freeze_days_used);
            $frozenDays = min($elapsedDays, $remainingAllowance);

            $baseEndDate = $locked->end_date ? $locked->end_date->copy()->startOfDay() : $effectiveDay->copy();
            $newEndDate = $baseEndDate->copy()->addDays($frozenDays);
            $newStatus = $newEndDate->toDateString() < $effectiveDay->toDateString() ? 'expired' : 'active';

            $locked->update([
                'status' => $newStatus,
                'end_date' => $newEndDate->toDateString(),
                'freeze_end_date' => $effectiveDay->toDateString(),
                'freeze_days_used' => (int) $locked->freeze_days_used + $frozenDays,
            ]);

            $openFreeze = MemberMembershipFreeze::where('member_membership_id', $locked->id)
                ->whereNull('unfreeze_date')
                ->latest('id')
                ->first();

            if ($openFreeze) {
                $openFreeze->update([
                    'unfreeze_date' => $effectiveDay->toDateString(),
                    'days' => $frozenDays,
                ]);
            }

            if ($locked->member) {
                $locked->member->syncStatusFromMemberships($effectiveDay);
            }

            AuditLog::create([
                'gym_id' => $locked->gym_id,
                'branch_id' => $locked->branch_id,
                'user_id' => $by?->id,
                'event' => $by ? 'membership.unfrozen' : 'membership.auto_unfrozen',
                'payload' => [
                    'membership_id' => $locked->id,
                    'frozen_days_added' => $frozenDays,
                    'new_end_date' => $newEndDate->toDateString(),
                ],
            ]);

            return [
                'frozen_days' => $frozenDays,
                'new_end_date' => $newEndDate->toDateString(),
                'membership' => $locked->fresh(['plan', 'freezes']),
            ];
        });
    }
}
