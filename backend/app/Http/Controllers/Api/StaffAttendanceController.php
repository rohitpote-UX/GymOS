<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceLog;
use App\Models\GymQrCode;
use App\Models\User;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Simple staff attendance (punch in / punch out) and the kiosk exit PIN.
 * Staff rows: attendance_logs.person_type = 'staff', user_id set, member_id null.
 * They are hidden from every member count by AttendanceLog's global scope.
 */
class StaffAttendanceController extends Controller
{
    private function staffRows()
    {
        return AttendanceLog::withoutGlobalScope(AttendanceLog::SCOPE_EXCLUDE_STAFF)->where('person_type', 'staff');
    }

    /** Any logged-in staff member punches for themselves: first punch = in, next = out (updates the out time). */
    public function punch(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_token' => ['nullable', 'string', 'max:120'],
        ]);

        /** @var User $user */
        $user = $request->user();
        $branchId = CurrentBranch::id() ?? $user->primary_branch_id;
        $method = 'app';

        if (!empty($validated['qr_token'])) {
            $qr = GymQrCode::where('token', $validated['qr_token'])->where('is_active', true)->first();
            if (!$qr) {
                return response()->json(['message' => 'This gate QR is not valid.'], 422);
            }
            $allowed = $user->isOwner()
                || (int) $user->primary_branch_id === (int) $qr->branch_id
                || $user->branches()->where('branches.id', $qr->branch_id)->exists();
            if (!$allowed) {
                return response()->json(['message' => 'This QR belongs to another branch.'], 403);
            }
            $branchId = $qr->branch_id;
            $method = 'staff_qr';
        }

        $today = $this->staffRows()
            ->where('user_id', $user->id)
            ->whereOnDate('check_in_at', now()->toDateString())
            ->latest('check_in_at')
            ->first();

        if (!$today) {
            $today = AttendanceLog::create([
                'gym_id' => CurrentGym::require(),
                'branch_id' => $branchId,
                'member_id' => null,
                'user_id' => $user->id,
                'person_type' => 'staff',
                'check_in_at' => now(),
                'method' => $method,
                'notes' => 'Staff punch in',
            ]);
            $state = 'in';
        } else {
            $today->update(['check_out_at' => now()]);
            $state = 'out';
        }

        return response()->json([
            'state' => $state,
            'message' => $state === 'in' ? 'Punched in.' : 'Punched out.',
            'today' => $this->presentRow($today->fresh()),
        ], $state === 'in' ? 201 : 200);
    }

    /** The signed-in staff member's own punch for today. */
    public function me(Request $request): JsonResponse
    {
        $row = $this->staffRows()
            ->where('user_id', $request->user()->id)
            ->whereOnDate('check_in_at', now()->toDateString())
            ->latest('check_in_at')
            ->first();

        return response()->json(['today' => $row ? $this->presentRow($row) : null]);
    }

    /** Owner / manager: every active staff member of the branch with today's in/out time. */
    public function today(Request $request): JsonResponse
    {
        $gymId = CurrentGym::require();
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        $date = now()->toDateString();

        $staff = User::where('gym_id', $gymId)
            ->where('is_active', true)
            ->whereNotIn('role', [User::ROLE_MEMBER, User::ROLE_SUPER_ADMIN])
            ->when($branchId, function ($q) use ($branchId) {
                $q->where(function ($w) use ($branchId) {
                    $w->where('primary_branch_id', $branchId)
                        ->orWhereHas('branches', fn ($b) => $b->where('branches.id', $branchId));
                });
            })
            ->orderBy('name')
            ->get(['id', 'name', 'role', 'primary_branch_id']);

        $rows = $this->staffRows()
            ->whereIn('user_id', $staff->pluck('id'))
            ->whereOnDate('check_in_at', $date)
            ->get()
            ->keyBy('user_id');

        return response()->json([
            'date' => $date,
            'staff' => $staff->map(fn (User $u) => [
                'user_id' => $u->id,
                'name' => $u->name,
                'role' => $u->role,
                'today' => isset($rows[$u->id]) ? $this->presentRow($rows[$u->id]) : null,
            ])->values(),
            'present' => $rows->count(),
            'total' => $staff->count(),
        ]);
    }

    /** Owner / manager: one staff member's present days in a month (YYYY-MM). */
    public function month(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer'],
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        $user = User::where('gym_id', CurrentGym::require())->findOrFail($validated['user_id']);
        $start = Carbon::createFromFormat('Y-m', $validated['month'] ?? now()->format('Y-m'))->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $days = $this->staffRows()
            ->where('user_id', $user->id)
            ->whereBetween('check_in_at', [$start, $end])
            ->orderBy('check_in_at')
            ->get()
            ->map(fn (AttendanceLog $row) => $this->presentRow($row))
            ->values();

        return response()->json([
            'user_id' => $user->id,
            'name' => $user->name,
            'month' => $start->format('Y-m'),
            'present_days' => $days->count(),
            'days' => $days,
            // Late marking needs branch opening hours, which are not stored yet.
            'late_days' => null,
        ]);
    }

    /** Owner sets (or changes) the 4-digit kiosk exit PIN. */
    public function setKioskPin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pin' => ['required', 'digits:4'],
        ]);

        $gym = CurrentGym::get();
        $gym->forceFill(['kiosk_pin_hash' => Hash::make($validated['pin'])])->save();

        return response()->json(['message' => 'Kiosk PIN saved.', 'has_pin' => true]);
    }

    public function kioskStatus(): JsonResponse
    {
        return response()->json(['has_pin' => !empty(CurrentGym::get()?->kiosk_pin_hash)]);
    }

    /** Leave kiosk mode: correct PIN required; 5 wrong tries lock exit for 5 minutes. */
    public function unlockKiosk(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pin' => ['required', 'digits:4'],
        ]);

        $gym = CurrentGym::get();
        $key = 'kiosk-unlock:' . $gym->id . ':' . $request->user()->id;

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json([
                'message' => 'Too many wrong tries. Try again in a few minutes.',
                'retry_after' => RateLimiter::availableIn($key),
            ], 429);
        }

        if (empty($gym->kiosk_pin_hash) || !Hash::check($validated['pin'], $gym->kiosk_pin_hash)) {
            RateLimiter::hit($key, 300);

            return response()->json(['message' => 'Wrong PIN.'], 422);
        }

        RateLimiter::clear($key);

        return response()->json(['message' => 'Unlocked.']);
    }

    private function presentRow(AttendanceLog $row): array
    {
        return [
            'id' => $row->id,
            'date' => $row->check_in_at?->toDateString(),
            'in' => $row->check_in_at?->format('H:i'),
            'out' => $row->check_out_at?->format('H:i'),
            'method' => $row->method,
            'branch_id' => $row->branch_id,
        ];
    }
}
