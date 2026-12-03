<?php

namespace App\Models;

use App\Models\Concerns\BelongsToGym;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Member extends Model
{
    use HasFactory, SoftDeletes, BelongsToGym;

    protected $fillable = [
        'gym_id',
        'primary_branch_id',
        'assigned_trainer_id',
        'member_code',
        'client_uuid',
        'first_name',
        'last_name',
        'email',
        'phone',
        'gender',
        'dob',
        'address',
        'emergency_contact_name',
        'emergency_contact_phone',
        'blood_group',
        'status',
        'joined_date',
        'avatar_url',
        'photo_data',
        'notes',
        'total_fees_billed',
        'total_fees_paid',
        'outstanding_balance',
    ];

    protected function casts(): array
    {
        return [
            'dob' => 'date',
            'joined_date' => 'date',
            'total_fees_billed' => 'decimal:2',
            'total_fees_paid' => 'decimal:2',
            'outstanding_balance' => 'decimal:2',
        ];
    }

    public function primaryBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'primary_branch_id');
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_trainer_id');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(MemberMembership::class);
    }

    public function activeMembership(): HasOne
    {
        $today = now()->toDateString();

        return $this->hasOne(MemberMembership::class)->ofMany(
            ['end_date' => 'max', 'id' => 'max'],
            function ($query) use ($today) {
                $query->where('status', 'active')
                    ->whereDate('start_date', '<=', $today)
                    ->whereDate('end_date', '>=', $today);
            }
        );
    }

    public function currentMembership(): HasOne
    {
        $today = now()->toDateString();

        return $this->hasOne(MemberMembership::class)->ofMany(
            ['end_date' => 'max', 'id' => 'max'],
            function ($query) use ($today) {
                $query->whereIn('status', ['active', 'frozen'])
                    ->whereDate('start_date', '<=', $today)
                    ->whereDate('end_date', '>=', $today);
            }
        );
    }

    public function nextMembership(): HasOne
    {
        $today = now()->toDateString();

        return $this->hasOne(MemberMembership::class)->ofMany(
            ['start_date' => 'min', 'id' => 'min'],
            function ($query) use ($today) {
                $query->whereIn('status', ['active', 'frozen'])
                    ->whereDate('start_date', '>', $today);
            }
        );
    }

    /**
     * Recompute member.status from current/upcoming memberships unless manually set inactive.
     */
    public function syncStatusFromMemberships(?CarbonInterface $on = null): void
    {
        if ($this->status === 'inactive') {
            return;
        }

        $day = ($on ? $on->copy() : now())->toDateString();

        $current = $this->memberships()
            ->whereIn('status', ['active', 'frozen'])
            ->whereDate('start_date', '<=', $day)
            ->whereDate('end_date', '>=', $day)
            ->orderByDesc('end_date')
            ->first();

        if ($current) {
            $nextStatus = $current->status === 'frozen' ? 'frozen' : 'active';
        } else {
            $hasFuture = $this->memberships()
                ->where('status', 'active')
                ->whereDate('start_date', '>', $day)
                ->exists();

            $nextStatus = $hasFuture ? 'active' : 'expired';
        }

        if ($this->status !== $nextStatus) {
            $this->update(['status' => $nextStatus]);
        }
    }

    /**
     * Evaluate whether this member can check in on $on and why if not.
     *
     * @return array{valid: bool, membership: ?MemberMembership, reason: ?string, is_expired: bool, is_frozen: bool, remaining_days: int, message: string}
     */
    public function attendanceEligibility(?\Carbon\CarbonInterface $on = null): array
    {
        $now = $on ?? now();

        if ($this->status === 'inactive') {
            return [
                'valid' => false,
                'membership' => null,
                'reason' => 'none',
                'is_expired' => true,
                'is_frozen' => false,
                'remaining_days' => 0,
                'message' => "{$this->first_name}'s profile is inactive.",
            ];
        }

        $current = $this->currentMembership()->with('plan')->first();
        if ($current && $current->isValidOn($now)) {
            return [
                'valid' => true,
                'membership' => $current,
                'reason' => null,
                'is_expired' => false,
                'is_frozen' => false,
                'remaining_days' => $current->daysLeft($now),
                'message' => 'Active',
            ];
        }

        if ($current && $current->status === 'frozen') {
            return [
                'valid' => false,
                'membership' => $current,
                'reason' => 'frozen',
                'is_expired' => false,
                'is_frozen' => true,
                'remaining_days' => 0,
                'message' => "{$this->first_name}'s membership is on hold.",
            ];
        }

        $next = $this->nextMembership()->with('plan')->first();
        if ($next) {
            return [
                'valid' => false,
                'membership' => $next,
                'reason' => 'not_started',
                'is_expired' => false,
                'is_frozen' => $next->status === 'frozen',
                'remaining_days' => 0,
                'message' => "{$this->first_name}'s membership starts on {$next->start_date->toDateString()}.",
            ];
        }

        $latest = $this->memberships()->orderByDesc('end_date')->first();
        if ($latest && $latest->status === 'frozen') {
            return [
                'valid' => false,
                'membership' => $latest,
                'reason' => 'frozen',
                'is_expired' => false,
                'is_frozen' => true,
                'remaining_days' => 0,
                'message' => "{$this->first_name}'s membership is on hold.",
            ];
        }

        if ($latest && $latest->end_date && $latest->end_date->toDateString() < $now->toDateString()) {
            return [
                'valid' => false,
                'membership' => $latest,
                'reason' => 'expired',
                'is_expired' => true,
                'is_frozen' => false,
                'remaining_days' => 0,
                'message' => "{$this->first_name}'s membership has expired.",
            ];
        }

        return [
            'valid' => false,
            'membership' => $latest,
            'reason' => 'none',
            'is_expired' => true,
            'is_frozen' => false,
            'remaining_days' => 0,
            'message' => "{$this->first_name} does not have an active membership.",
        ];
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function attendance(): HasMany
    {
        return $this->hasMany(AttendanceLog::class);
    }

    public function ledger(): HasMany
    {
        return $this->hasMany(MemberLedger::class);
    }

    public function ptSessions(): HasMany
    {
        return $this->hasMany(PtSession::class);
    }

    public function posOrders(): HasMany
    {
        return $this->hasMany(PosOrder::class);
    }

    public function workoutPlans(): HasMany
    {
        return $this->hasMany(MemberWorkoutPlan::class);
    }

    public function activeWorkoutPlan(): HasOne
    {
        return $this->hasOne(MemberWorkoutPlan::class)
            ->where('status', 'active')
            ->where('is_active', true)
            ->latestOfMany();
    }

    public function workoutSessions(): HasMany
    {
        return $this->hasMany(MemberWorkoutSession::class);
    }

    public function dietPlans(): HasMany
    {
        return $this->hasMany(MemberDietPlan::class);
    }

    public function activeDietPlan(): HasOne
    {
        return $this->hasOne(MemberDietPlan::class)
            ->where('status', 'active')
            ->latestOfMany();
    }

    public function mealLogs(): HasMany
    {
        return $this->hasMany(MemberMealLog::class);
    }

    public function progressLogs(): HasMany
    {
        return $this->hasMany(MemberProgressLog::class)->orderBy('log_date', 'desc');
    }

    public function latestProgressLog(): HasOne
    {
        return $this->hasOne(MemberProgressLog::class)->latestOfMany('log_date');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function waterLogs(): HasMany
    {
        return $this->hasMany(MemberWaterLog::class);
    }

    public function fitnessGoals(): HasMany
    {
        return $this->hasMany(MemberFitnessGoal::class);
    }

    public function activeFitnessGoal(): HasOne
    {
        return $this->hasOne(MemberFitnessGoal::class)
            ->where('status', 'in_progress')
            ->latestOfMany();
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    /**
     * Recalculate member total fees billed, paid, and outstanding balance on server.
     */
    public function recalculateBalances(): void
    {
        $totalBilled = (float) $this->memberships()
            ->whereNull('cancelled_at')
            ->sum('final_price');

        $totalPaid = (float) $this->payments()
            ->where('status', 'completed')
            ->where('type', 'payment')
            ->sum('amount');

        $totalRefunds = (float) $this->payments()
            ->where('status', 'completed')
            ->where('type', 'refund')
            ->sum('amount');

        $posBilled = (float) $this->posOrders()
            ->where('status', '!=', 'cancelled')
            ->sum('total_amount');

        $posPaid = (float) $this->posOrders()
            ->where('status', '!=', 'cancelled')
            ->sum('paid_amount');

        $netPaid = ($totalPaid - $totalRefunds) + $posPaid;
        $overallBilled = $totalBilled + $posBilled;
        $outstanding = max(0, $overallBilled - $netPaid);

        $this->update([
            'total_fees_billed' => $overallBilled,
            'total_fees_paid' => $netPaid,
            'outstanding_balance' => $outstanding,
        ]);
    }
}
