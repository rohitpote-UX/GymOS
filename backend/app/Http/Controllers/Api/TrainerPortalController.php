<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\AuditLog;
use App\Models\Member;
use App\Models\MemberDietPlan;
use App\Models\MemberProgressLog;
use App\Models\MemberWorkoutPlan;
use App\Models\MemberWorkoutSession;
use App\Models\PtSession;
use App\Models\User;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TrainerPortalController extends Controller
{
    protected function assertMemberAccessible(Request $request, int $memberId): Member
    {
        $gymId = CurrentGym::require();
        $member = Member::where('gym_id', $gymId)->findOrFail($memberId);
        $user = $request->user();

        if ($user->role === User::ROLE_TRAINER && (int) $member->assigned_trainer_id !== (int) $user->id) {
            abort(response()->json([
                'message' => 'This member is not assigned to you.',
            ], 403));
        }

        return $member;
    }
    /**
     * Resolve the trainer user from request.
     */
    protected function resolveTrainer(Request $request): User
    {
        $user = $request->user();

        // If trainer user
        if ($user->role === 'trainer') {
            return $user;
        }

        // Staff preview / trainerId parameter
        $trainerId = $request->query('trainer_id') ?: $request->input('trainer_id');
        if ($trainerId) {
            return User::where('gym_id', CurrentGym::require())->findOrFail($trainerId);
        }

        // Fallback to first trainer in gym
        $trainer = User::where('gym_id', CurrentGym::require())->where('role', 'trainer')->first();
        return $trainer ?: $user;
    }

    public function dashboard(Request $request)
    {
        $user = $request->user();
        $gymId = CurrentGym::require();
        $now = Carbon::now();
        $monthStart = $now->copy()->startOfMonth()->toDateString();
        $monthEnd = $now->copy()->endOfMonth()->toDateString();

        // Owners and managers can see the whole team (all=1) or one trainer (trainer_id).
        $wholeTeam = $user->role !== User::ROLE_TRAINER && !$request->filled('trainer_id') && $request->boolean('all');
        $trainer = $wholeTeam ? null : $this->resolveTrainer($request);
        $scope = function ($q) use ($trainer, $gymId) {
            $q->where('gym_id', $gymId);
            $trainer ? $q->where('trainer_id', $trainer->id) : $q->whereNotNull('trainer_id');
        };

        $assignedMembersCount = Member::where('gym_id', $gymId)
            ->where('status', 'active')
            ->when(
                $trainer,
                fn ($q) => $q->where('assigned_trainer_id', $trainer->id),
                fn ($q) => $q->whereNotNull('assigned_trainer_id')
            )
            ->count();

        $todaySessions = PtSession::with([
            'member:id,first_name,last_name,phone,member_code',
            'trainer:id,name',
            'membership:id,total_pt_sessions,completed_pt_sessions',
        ])
            ->where($scope)
            ->whereOnDate('session_date', $now->toDateString())
            ->orderBy('start_time')
            ->get()
            ->each(function (PtSession $s) {
                $m = $s->membership;
                $s->setAttribute('sessions_left', $m && (int) $m->total_pt_sessions > 0
                    ? max(0, (int) $m->total_pt_sessions - (int) $m->completed_pt_sessions)
                    : null);
            });

        // Earnings: each trainer's completed sessions × that trainer's own session rate.
        $doneByTrainer = PtSession::where($scope)
            ->where('status', 'completed')
            ->whereBetween('session_date', [$monthStart, $monthEnd])
            ->selectRaw('trainer_id, COUNT(*) as n')
            ->groupBy('trainer_id')
            ->pluck('n', 'trainer_id');
        $rates = User::whereIn('id', $doneByTrainer->keys())->pluck('pt_session_rate', 'id');
        $completedSessionsMonth = (int) $doneByTrainer->sum();
        $sessionEarnings = round($doneByTrainer->reduce(fn ($sum, $n, $tid) => $sum + $n * (float) ($rates[$tid] ?? 0), 0.0), 2);

        return response()->json([
            'trainer' => $trainer ? [
                'id' => $trainer->id,
                'name' => $trainer->name,
                'specialization' => $trainer->specialization,
                'phone' => $trainer->phone,
                'avatar_url' => $trainer->avatar_url,
                'base_salary' => (float) $trainer->base_salary,
                'session_rate' => (float) $trainer->pt_session_rate,
                'commission_percent' => (float) $trainer->commission_percent,
            ] : null,
            'trainers' => $user->role === User::ROLE_TRAINER ? [] : User::where('gym_id', $gymId)
                ->where('role', User::ROLE_TRAINER)
                ->orderBy('name')
                ->get(['id', 'name']),
            'metrics' => [
                'assigned_members_count' => $assignedMembersCount,
                'today_sessions_count' => $todaySessions->count(),
                'completed_sessions_month' => $completedSessionsMonth,
                'session_earnings_month' => $sessionEarnings,
            ],
            'today_sessions' => $todaySessions,
        ]);
    }

    public function members(Request $request)
    {
        $gymId = CurrentGym::require();
        $user = $request->user();
        $allForGym = $user->role !== User::ROLE_TRAINER && $request->boolean('all');

        $query = Member::with([
            // Qualified columns: activeMembership is an ofMany join (unqualified ones are ambiguous).
            'activeMembership' => fn ($q) => $q->select(
                'member_memberships.id',
                'member_memberships.member_id',
                'member_memberships.membership_plan_id',
                'member_memberships.end_date'
            ),
            'activeMembership.plan:id,name',
            'primaryBranch:id,name',
        ])
            ->where('gym_id', $gymId)
            ->addSelect([
                'has_workout_flag' => MemberWorkoutPlan::selectRaw('1')
                    ->whereColumn('member_id', 'members.id')
                    ->where('status', 'active')
                    ->limit(1),
                'has_diet_flag' => MemberDietPlan::selectRaw('1')
                    ->whereColumn('member_id', 'members.id')
                    ->where('status', 'active')
                    ->limit(1),
                'active_workout_end' => MemberWorkoutPlan::select('end_date')
                    ->whereColumn('member_id', 'members.id')
                    ->where('status', 'active')
                    ->orderBy('end_date')
                    ->limit(1),
                'active_diet_end' => MemberDietPlan::select('end_date')
                    ->whereColumn('member_id', 'members.id')
                    ->where('status', 'active')
                    ->orderBy('end_date')
                    ->limit(1),
                'last_visit_at' => AttendanceLog::select('check_in_at')
                    ->whereColumn('member_id', 'members.id')
                    ->orderByDesc('check_in_at')
                    ->limit(1),
            ]);

        if (!$allForGym) {
            $trainer = $this->resolveTrainer($request);
            $query->where('assigned_trainer_id', $trainer->id);
        } elseif ($request->filled('trainer_id')) {
            $query->where('assigned_trainer_id', (int) $request->query('trainer_id'));
        }

        $members = $query->latest('id')->get();
        $memberIds = $members->pluck('id');

        $logsByMember = $memberIds->isEmpty()
            ? collect()
            : MemberProgressLog::where('gym_id', $gymId)
                ->whereIn('member_id', $memberIds)
                ->whereNotNull('weight_kg')
                ->orderBy('log_date')
                ->orderBy('id')
                ->get(['member_id', 'log_date', 'weight_kg'])
                ->groupBy('member_id');

        $today = Carbon::today();
        $cutoff30 = $today->copy()->subDays(30)->toDateString();

        $enriched = $members->map(function (Member $m) use ($logsByMember, $today, $cutoff30) {
            $wEnd = $m->active_workout_end ? Carbon::parse($m->active_workout_end)->toDateString() : null;
            $dEnd = $m->active_diet_end ? Carbon::parse($m->active_diet_end)->toDateString() : null;
            $ends = array_values(array_filter([$wEnd, $dEnd]));
            sort($ends);
            $planEndsOn = $ends[0] ?? null;

            $lastVisit = $m->last_visit_at ? Carbon::parse($m->last_visit_at)->toDateString() : null;
            $daysAbsent = $lastVisit ? (int) Carbon::parse($lastVisit)->startOfDay()->diffInDays($today) : null;

            $logs = $logsByMember->get($m->id, collect());
            $lastLog = $logs->last();
            $lastWeight = $lastLog ? round((float) $lastLog->weight_kg, 1) : null;
            $weightChange30d = null;

            if ($lastLog && Carbon::parse($lastLog->log_date)->toDateString() >= $cutoff30 && $logs->count() >= 2) {
                $baseline = $logs->first(fn ($l) => Carbon::parse($l->log_date)->toDateString() >= $cutoff30 && $l->id !== $lastLog->id)
                    ?? $logs->slice(-2, 1)->first();
                if ($baseline) {
                    $weightChange30d = round((float) $lastLog->weight_kg - (float) $baseline->weight_kg, 1);
                }
            }

            $arr = $m->toArray();
            unset(
                $arr['has_workout_flag'],
                $arr['has_diet_flag'],
                $arr['active_workout_end'],
                $arr['active_diet_end'],
                $arr['last_visit_at']
            );
            $arr['has_workout'] = (bool) $m->has_workout_flag;
            $arr['has_diet'] = (bool) $m->has_diet_flag;
            $arr['plan_ends_on'] = $planEndsOn;
            $arr['last_visit'] = $lastVisit;
            $arr['days_absent'] = $daysAbsent;
            $arr['last_weight'] = $lastWeight;
            $arr['weight_change_30d'] = $weightChange30d;

            return $arr;
        });

        return response()->json([
            'members' => $enriched->values(),
        ]);
    }

    public function sessions(Request $request)
    {
        $user = $request->user();
        $allForGym = $user->role !== User::ROLE_TRAINER && $request->boolean('all');

        $query = PtSession::with(['member:id,first_name,last_name,phone,member_code', 'trainer:id,name']);

        if (!$allForGym) {
            $trainer = $this->resolveTrainer($request);
            $query->where('trainer_id', $trainer->id);
        } elseif ($request->filled('trainer_id')) {
            $query->where('trainer_id', (int) $request->query('trainer_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('from')) {
            $query->whereOnDate('session_date', '>=', $request->query('from'));
        }

        if ($request->filled('to')) {
            $query->whereOnDate('session_date', '<=', $request->query('to'));
        }

        $sessions = $query->orderByDesc('session_date')->orderByDesc('start_time')->paginate(25);

        return response()->json([
            'sessions' => $sessions,
        ]);
    }

    public function completeSession(Request $request, $id)
    {
        $session = PtSession::where('gym_id', CurrentGym::require())->findOrFail($id);
        $user = $request->user();
        if ($user->role === User::ROLE_TRAINER && (int) $session->trainer_id !== (int) $user->id) {
            abort(response()->json(['message' => 'This session is not assigned to you.'], 403));
        }

        $validated = $request->validate([
            'notes' => 'nullable|string|max:500',
            'client_feedback' => 'nullable|string|max:500',
            'status' => 'nullable|string|in:completed,no_show,cancelled',
        ]);

        $newStatus = $validated['status'] ?? 'completed';
        $wasCompleted = $session->status === 'completed';
        DB::transaction(function () use ($session, $validated, $newStatus, $wasCompleted) {
            $session->update([
                'status' => $newStatus,
                'completed_at' => $newStatus === 'completed' ? ($session->completed_at ?? now()) : null,
                'trainer_notes' => $validated['notes'] ?? $session->trainer_notes,
                'client_feedback' => $validated['client_feedback'] ?? $session->client_feedback,
            ]);

            // Keep the member's PT package count right (sessions left = total − completed).
            $membership = $session->membership;
            if ($membership && !$wasCompleted && $newStatus === 'completed') {
                $membership->increment('completed_pt_sessions');
            } elseif ($membership && $wasCompleted && $newStatus !== 'completed' && $membership->completed_pt_sessions > 0) {
                $membership->decrement('completed_pt_sessions');
            }
        });

        AuditLog::record('trainer.session_completed', [
            'session_id' => $session->id,
            'trainer_id' => $session->trainer_id,
            'member_id' => $session->member_id,
            'status' => $newStatus,
        ]);

        return response()->json([
            'message' => $newStatus === 'completed'
                ? 'PT Session marked as completed successfully'
                : 'PT Session status updated',
            'session' => $session->fresh(['member']),
        ]);
    }

    public function assignWorkout(Request $request)
    {
        $trainer = $this->resolveTrainer($request);
        $gymId = CurrentGym::require();

        $validated = $request->validate([
            'member_id' => ['required', Rule::exists('members', 'id')->where('gym_id', $gymId)],
            'title' => 'required|string|max:150',
            'goal' => 'required|string|in:fat_loss,weight_loss,muscle_hypertrophy,strength_conditioning,strength_training,general_fitness,beginner_fitness,home_workout,women_fitness,senior_fitness,rehab',
            'difficulty' => 'required|string|in:beginner,intermediate,advanced',
            'days_per_week' => 'required|integer|min:1|max:7',
            'exercises' => 'required|array|min:1',
            'notes' => 'nullable|string',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $member = $this->assertMemberAccessible($request, (int) $validated['member_id']);

        $plan = MemberWorkoutPlan::create([
            'gym_id' => $gymId,
            'member_id' => $member->id,
            'trainer_id' => $trainer->id,
            'title' => $validated['title'],
            'goal' => $validated['goal'],
            'difficulty' => $validated['difficulty'],
            'days_per_week' => $validated['days_per_week'],
            'exercises' => $validated['exercises'],
            'notes' => $validated['notes'] ?? null,
            'start_date' => $validated['start_date'] ?? now()->toDateString(),
            'end_date' => $validated['end_date'] ?? now()->addMonths(2)->toDateString(),
            'is_active' => true,
        ]);

        AuditLog::record('workout_plan.assigned', [
            'plan_id' => $plan->id,
            'member_id' => $plan->member_id,
            'trainer_id' => $trainer->id,
            'title' => $plan->title,
        ]);

        return response()->json([
            'message' => 'Workout routine assigned to member successfully',
            'workout_plan' => $plan->load('member:id,first_name,last_name'),
        ], 201);
    }

    public function logProgress(Request $request)
    {
        $trainer = $this->resolveTrainer($request);
        $gymId = CurrentGym::require();

        $validated = $request->validate([
            'member_id' => ['required', Rule::exists('members', 'id')->where('gym_id', $gymId)],
            'log_date' => 'nullable|date',
            'weight_kg' => 'nullable|numeric|min:20|max:300',
            'body_fat_percent' => 'nullable|numeric|min:3|max:60',
            'chest_cm' => 'nullable|numeric|min:30|max:200',
            'waist_cm' => 'nullable|numeric|min:30|max:200',
            'arms_cm' => 'nullable|numeric|min:15|max:70',
            'notes' => 'nullable|string|max:500',
        ]);

        $member = $this->assertMemberAccessible($request, (int) $validated['member_id']);

        $log = MemberProgressLog::create([
            'gym_id' => $gymId,
            'member_id' => $member->id,
            'logged_by_user_id' => $trainer->id,
            'log_date' => $validated['log_date'] ?? now()->toDateString(),
            'weight_kg' => $validated['weight_kg'] ?? null,
            'body_fat_percent' => $validated['body_fat_percent'] ?? null,
            'chest_cm' => $validated['chest_cm'] ?? null,
            'waist_cm' => $validated['waist_cm'] ?? null,
            'arms_cm' => $validated['arms_cm'] ?? null,
            'notes' => $validated['notes'] ?? null,
        ]);

        return response()->json([
            'message' => 'Progress log recorded successfully',
            'log' => $log,
        ], 201);
    }

    /**
     * Fitness overview metrics and assigned members triage for trainer.
     */
    public function fitnessOverview(Request $request)
    {
        $trainer = $this->resolveTrainer($request);
        $gymId = CurrentGym::require();
        $today = Carbon::today()->toDateString();
        $sevenDaysLater = Carbon::today()->addDays(7)->toDateString();

        $assignedMembers = Member::with([
            'activeWorkoutPlan',
            'activeDietPlan',
            'latestProgressLog',
            'workoutSessions' => function ($q) {
                $q->latest('session_date')->take(5);
            },
        ])
        ->where('gym_id', $gymId)
        ->where('assigned_trainer_id', $trainer->id)
        ->where('status', 'active')
        ->get();

        $assignedMemberIds = $assignedMembers->pluck('id');

        $activeWorkoutPlansCount = MemberWorkoutPlan::where('gym_id', $gymId)
            ->whereIn('member_id', $assignedMemberIds)
            ->where('status', 'active')
            ->count();

        $activeDietPlansCount = MemberDietPlan::where('gym_id', $gymId)
            ->whereIn('member_id', $assignedMemberIds)
            ->where('status', 'active')
            ->count();

        $todayCompletions = MemberWorkoutSession::where('gym_id', $gymId)
            ->whereIn('member_id', $assignedMemberIds)
            ->whereOnDate('session_date', $today)
            ->where('status', 'completed')
            ->count();

        $expiringPlans = MemberWorkoutPlan::with('member:id,first_name,last_name,phone')
            ->where('gym_id', $gymId)
            ->whereIn('member_id', $assignedMemberIds)
            ->where('status', 'active')
            ->whereBetween('end_date', [$today, $sevenDaysLater])
            ->get();

        return response()->json([
            'metrics' => [
                'assigned_members_count' => $assignedMembers->count(),
                'active_workout_plans_count' => $activeWorkoutPlansCount,
                'active_diet_plans_count' => $activeDietPlansCount,
                'today_workout_completions' => $todayCompletions,
                'expiring_plans_count' => $expiringPlans->count(),
            ],
            'assigned_members' => $assignedMembers,
            'expiring_plans' => $expiringPlans,
        ]);
    }

    /**
     * Get a member's full fitness dossier (plans, session logs, progress history).
     */
    public function memberFitnessDetail(Request $request, $id)
    {
        $gymId = CurrentGym::require();
        $member = $this->assertMemberAccessible($request, (int) $id);

        $workoutPlans = MemberWorkoutPlan::where('gym_id', $gymId)
            ->where('member_id', $id)
            ->latest('id')
            ->get();

        $dietPlans = MemberDietPlan::where('gym_id', $gymId)
            ->where('member_id', $id)
            ->latest('id')
            ->get();

        $sessions = MemberWorkoutSession::where('gym_id', $gymId)
            ->where('member_id', $id)
            ->latest('session_date')
            ->take(20)
            ->get();

        $progressLogs = MemberProgressLog::where('gym_id', $gymId)
            ->where('member_id', $id)
            ->latest('log_date')
            ->take(30)
            ->get();

        return response()->json([
            'member' => $member,
            'workout_plans' => $workoutPlans,
            'diet_plans' => $dietPlans,
            'sessions' => $sessions,
            'progress_logs' => $progressLogs,
        ]);
    }

    /**
     * Quick assign diet plan for trainer.
     */
    public function assignDiet(Request $request)
    {
        $trainer = $this->resolveTrainer($request);
        $gymId = CurrentGym::require();

        $validated = $request->validate([
            'member_id' => ['required', Rule::exists('members', 'id')->where('gym_id', $gymId)],
            'title' => 'required|string|max:150',
            'goal' => 'required|string|max:60',
            'dietary_preference' => 'required|string|in:vegetarian,non_vegetarian,vegan,eggetarian,jain',
            'food_allergies' => 'nullable|string',
            'food_preferences' => 'nullable|string',
            'target_calories' => 'nullable|integer',
            'target_protein_g' => 'nullable|integer',
            'target_carbs_g' => 'nullable|integer',
            'target_fat_g' => 'nullable|integer',
            'meals' => 'required|array|min:1',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $member = $this->assertMemberAccessible($request, (int) $validated['member_id']);

        // Archive previous active diet plan
        MemberDietPlan::where('gym_id', $gymId)
            ->where('member_id', $member->id)
            ->where('status', 'active')
            ->update(['status' => 'archived']);

        $plan = MemberDietPlan::create([
            'gym_id' => $gymId,
            'branch_id' => $member->primary_branch_id,
            'member_id' => $member->id,
            'trainer_id' => $trainer->id,
            'title' => $validated['title'],
            'goal' => $validated['goal'],
            'dietary_preference' => $validated['dietary_preference'],
            'food_allergies' => $validated['food_allergies'] ?? null,
            'food_preferences' => $validated['food_preferences'] ?? null,
            'target_calories' => $validated['target_calories'] ?? 2000,
            'target_protein_g' => $validated['target_protein_g'] ?? 120,
            'target_carbs_g' => $validated['target_carbs_g'] ?? 200,
            'target_fat_g' => $validated['target_fat_g'] ?? 60,
            'meals' => $validated['meals'],
            'start_date' => $validated['start_date'] ?? now()->toDateString(),
            'end_date' => $validated['end_date'] ?? now()->addMonths(2)->toDateString(),
            'notes' => $validated['notes'] ?? null,
            'status' => 'active',
            'version' => 1,
        ]);

        AuditLog::record('diet_plan.assigned', [
            'plan_id' => $plan->id,
            'member_id' => $plan->member_id,
            'trainer_id' => $trainer->id,
            'title' => $plan->title,
        ]);

        return response()->json([
            'message' => 'Diet plan assigned successfully',
            'diet_plan' => $plan->load('member:id,first_name,last_name'),
        ], 201);
    }
}
