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
use Illuminate\Support\Facades\DB;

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
                    ->whereOnDate('start_date', '<=', $today)
                    ->whereOnDate('end_date', '>=', $today);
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
                    ->whereOnDate('start_date', '<=', $today)
                    ->whereOnDate('end_date', '>=', $today);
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
                    ->whereOnDate('start_date', '>', $today);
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
            ->whereOnDate('start_date', '<=', $day)
            ->whereOnDate('end_date', '>=', $day)
            ->orderByDesc('end_date')
            ->first();

        if ($current) {
            $nextStatus = $current->status === 'frozen' ? 'frozen' : 'active';
        } else {
            $hasFuture = $this->memberships()
                ->where('status', 'active')
                ->whereOnDate('start_date', '>', $day)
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
    /**
     * Authoritative breakdown of a member's open dues and unallocated credit.
     *
     * @return array{membership: float, store: float, total: float, credit: float}
     */
    public function dueBreakdown(): array
    {
        $membershipDue = (float) Invoice::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->where('status', '!=', 'cancelled')
            ->where('balance_due', '>', 0)
            ->sum('balance_due');

        $storeDue = (float) PosOrder::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->where('balance_due', '>', 0)
            ->sum('balance_due');

        $completedPayments = (float) Payment::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->where('type', 'payment')
            ->where('status', 'completed')
            ->sum('amount');

        $allocatedPayments = (float) DB::table('payment_allocations')
            ->join('payments', 'payment_allocations.payment_id', '=', 'payments.id')
            ->where('payments.gym_id', $this->gym_id)
            ->where('payments.member_id', $this->id)
            ->where('payments.type', 'payment')
            ->where('payments.status', 'completed')
            ->sum('payment_allocations.amount');

        $membership = round(max(0.0, $membershipDue), 2);
        $store = round(max(0.0, $storeDue), 2);
        $total = round($membership + $store, 2);
        if ($total <= 0.005) {
            $total = 0.0;
        }
        $credit = round(max(0.0, $completedPayments - $allocatedPayments), 2);
        if ($credit <= 0.005) {
            $credit = 0.0;
        }

        return [
            'membership' => $membership,
            'store' => $store,
            'total' => $total,
            'credit' => $credit,
        ];
    }

    /**
     * Authoritatively recalculate and persist aggregate member billing metrics.
     * Refunds never increase outstanding dues.
     */
    public function recalculateBalances(): void
    {
        $breakdown = $this->dueBreakdown();

        $invoiceBilled = (float) Invoice::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->where('status', '!=', 'cancelled')
            ->sum('total_amount');

        $posBilled = (float) PosOrder::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->sum('total_amount');

        $allocatedPaid = (float) DB::table('payment_allocations')
            ->join('payments', 'payment_allocations.payment_id', '=', 'payments.id')
            ->join('invoices', 'payment_allocations.invoice_id', '=', 'invoices.id')
            ->where('payments.gym_id', $this->gym_id)
            ->where('payments.member_id', $this->id)
            ->where('payments.type', 'payment')
            ->where('payments.status', 'completed')
            ->where('invoices.status', '!=', 'cancelled')
            ->whereNull('invoices.deleted_at')
            ->sum('payment_allocations.amount');

        $posPaid = (float) PosOrder::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->sum('paid_amount');

        $totalRefunds = (float) Payment::withoutGlobalScope('gym')
            ->where('gym_id', $this->gym_id)
            ->where('member_id', $this->id)
            ->where('type', 'refund')
            ->where('status', 'completed')
            ->sum('amount');

        $overallBilled = round(max(0.0, $invoiceBilled + $posBilled), 2);
        $netPaid = round(max(0.0, ($allocatedPaid + $posPaid) - $totalRefunds), 2);

        $this->update([
            'total_fees_billed' => $overallBilled,
            'total_fees_paid' => $netPaid,
            'outstanding_balance' => $breakdown['total'],
        ]);
    }
}
