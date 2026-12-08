<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceLog;
use App\Models\AuditLog;
use App\Models\Member;
use App\Support\CheckInDesk;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AttendanceController extends Controller
{
    public function index(Request $request)
    {
        $query = AttendanceLog::with([
            'member:id,first_name,last_name,member_code,phone,avatar_url,photo_data',
            'branch:id,name,code',
            'verifier:id,name',
        ]);

        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        $date = $request->input('date', now()->toDateString());
        $query->whereOnDate('check_in_at', $date);

        if ($request->filled('method')) {
            $query->where('method', $request->input('method'));
        }

        if ($request->filled('search')) {
            $search = '%' . $request->input('search') . '%';
            $query->whereHas('member', function ($q) use ($search) {
                $q->where('first_name', 'like', $search)
                  ->orWhere('last_name', 'like', $search)
                  ->orWhere('member_code', 'like', $search)
                  ->orWhere('phone', 'like', $search);
            });
        }

        $logs = $query->latest('check_in_at')->paginate($request->input('per_page', 30));

        return response()->json($logs);
    }

    public function checkIn(Request $request)
    {
        $validated = $request->validate([
            'member_id' => ['required', 'exists:members,id'],
            'branch_id' => ['nullable', 'exists:branches,id'],
            'check_in_at' => ['nullable', 'date'],
            'method' => ['nullable', 'in:front_desk,qr_scan,biometric,manual,kiosk'],
            'client_uuid' => ['nullable', 'uuid'],
            'override' => ['nullable', 'boolean'],
            'reason_note' => ['nullable', 'string', 'max:255'],
        ]);

        // Idempotency: If check-in with this client_uuid exists, return it
        if (!empty($validated['client_uuid'])) {
            $existing = AttendanceLog::where('client_uuid', $validated['client_uuid'])->first();
            if ($existing) {
                return response()->json($existing->load('member'), 200);
            }
        }

        $member = Member::with('activeMembership.plan')->findOrFail($validated['member_id']);
        $branchId = $validated['branch_id'] ?? CurrentBranch::id() ?? $member->primary_branch_id;

        // Check if member is already checked in today without checking out
        $alreadyCheckedIn = AttendanceLog::where('member_id', $member->id)
            ->whereOnDate('check_in_at', now()->toDateString())
            ->whereNull('check_out_at')
            ->first();

        if ($alreadyCheckedIn) {
            return response()->json([
                'message' => __('messages.already_checked_in'),
                'log' => $alreadyCheckedIn->load('member'),
                'already_checked_in' => true,
                'result' => CheckInDesk::result($member, $member->attendanceEligibility(), $alreadyCheckedIn, true),
            ], 200);
        }

        $eligibility = $member->attendanceEligibility();
        $isOverride = false;
        $reasonNote = trim((string) ($validated['reason_note'] ?? ''));

        if (!$eligibility['valid']) {
            if (!$request->boolean('override') || $reasonNote === '') {
                return response()->json([
                    'success' => false,
                    'reason' => $eligibility['reason'],
                    'first_name' => $member->first_name,
                    'message' => ($request->boolean('override') && $reasonNote === '')
                        ? 'Please provide reason_note to override check-in.'
                        : $eligibility['message'],
                    'result' => CheckInDesk::result($member, $eligibility, null, false, $needsPhotoCheck ?? false),
                ], 422);
            }
            $isOverride = true;
        }

        $activeMembership = $eligibility['membership'];
        $isExpired = $eligibility['is_expired'];
        $isFrozen = $eligibility['is_frozen'];

        $log = AttendanceLog::create([
            'gym_id' => CurrentGym::require(),
            'branch_id' => $branchId,
            'member_id' => $member->id,
            'client_uuid' => $validated['client_uuid'] ?? null,
            'check_in_at' => $validated['check_in_at'] ?? now(),
            'method' => $validated['method'] ?? 'front_desk',
            'verified_by_user_id' => $request->user()->id,
            'notes' => $isOverride ? "Override ({$eligibility['reason']}): {$reasonNote}" : null,
        ]);

        if ($isOverride) {
            AuditLog::record('attendance.override', [
                'member_id' => $member->id,
                'branch_id' => $branchId,
                'reason' => $eligibility['reason'],
                'reason_note' => $reasonNote,
                'log_id' => $log->id,
            ], $branchId);
        }

        return response()->json([
            'message' => __('messages.checkin_recorded'),
            'log' => $log->load('member'),
            'membership_status' => $eligibility['valid'] ? 'active' : 'expired_or_none',
            'is_expired' => $isExpired,
            'is_frozen' => $isFrozen,
            'outstanding_balance' => (float) $member->outstanding_balance,
            'result' => CheckInDesk::result($member, $eligibility, $log, false),
        ], 201);
    }

    /**
     * QR check-in endpoint with instant member detection & validity inspection
     */
    /**
     * Phase 10: resolve a scanned pass to a member (no attendance row). Used by the counter.
     */
    public function resolvePass(Request $request)
    {
        $validated = $request->validate(['pass_payload' => ['required', 'string', 'max:500']]);
        $resolved = CheckInDesk::resolvePass($validated['pass_payload'], CurrentGym::require());
        $member = $resolved['member'];

        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => $resolved['error'] ?? 'Member not found.',
            ], $resolved['status'] === 200 ? 404 : $resolved['status']);
        }

        return response()->json([
            'success' => true,
            'needs_photo_check' => $resolved['needs_photo_check'],
            'member' => [
                'id' => $member->id,
                'first_name' => $member->first_name,
                'last_name' => $member->last_name,
                'member_code' => $member->member_code,
                'phone' => $member->phone,
                'photo_url' => CheckInDesk::photoUrl($member),
            ],
        ]);
    }

    public function qrCheckIn(Request $request)
    {
        $validated = $request->validate([
            'qr_data' => ['required', 'string'],
            'branch_id' => ['nullable', 'exists:branches,id'],
            'override' => ['nullable', 'boolean'],
            'reason_note' => ['nullable', 'string', 'max:255'],
        ]);

        $resolved = CheckInDesk::resolvePass($validated['qr_data'], CurrentGym::require());
        $member = $resolved['member'];
        $needsPhotoCheck = $resolved['needs_photo_check'];

        if (!$member) {
            return response()->json([
                'success' => false,
                'message' => $resolved['error'] ?? 'Member not found.',
            ], $resolved['status'] === 200 ? 404 : $resolved['status']);
        }

        $branchId = $validated['branch_id'] ?? CurrentBranch::id() ?? $member->primary_branch_id;

        $eligibility = $member->attendanceEligibility();
        $activeMembership = $eligibility['membership'];
        $isExpired = $eligibility['is_expired'];
        $isFrozen = $eligibility['is_frozen'];
        $remainingDays = $eligibility['remaining_days'];

        // Check duplicate check-in
        $alreadyCheckedIn = AttendanceLog::where('member_id', $member->id)
            ->whereOnDate('check_in_at', now()->toDateString())
            ->whereNull('check_out_at')
            ->first();

        if ($alreadyCheckedIn) {
            // Auto check-out on second tap if user wants
            if ($request->boolean('toggle_checkout')) {
                $alreadyCheckedIn->update(['check_out_at' => now()]);
                return response()->json([
                    'success' => true,
                    'action' => 'checked_out',
                    'message' => "Checked out {$member->full_name}.",
                    'log' => $alreadyCheckedIn->fresh('member'),
                ]);
            }

            return response()->json([
                'success' => true,
                'already_inside' => true,
                'message' => __('messages.already_checked_in'),
                'log' => $alreadyCheckedIn->load('member'),
                'member' => $member,
                'is_expired' => $isExpired,
                'is_frozen' => $isFrozen,
                'remaining_days' => $remainingDays,
                'outstanding_balance' => (float) $member->outstanding_balance,
                'needs_photo_check' => $needsPhotoCheck,
                'result' => CheckInDesk::result($member, $eligibility, $alreadyCheckedIn, true, $needsPhotoCheck),
            ], 200);
        }

        $isOverride = false;
        $reasonNote = trim((string) ($validated['reason_note'] ?? ''));

        if (!$eligibility['valid']) {
            if (!$request->boolean('override') || $reasonNote === '') {
                return response()->json([
                    'success' => false,
                    'reason' => $eligibility['reason'],
                    'first_name' => $member->first_name,
                    'message' => ($request->boolean('override') && $reasonNote === '')
                        ? 'Please provide reason_note to override check-in.'
                        : $eligibility['message'],
                    'result' => CheckInDesk::result($member, $eligibility, null, false, $needsPhotoCheck ?? false),
                ], 422);
            }
            $isOverride = true;
        }

        $log = AttendanceLog::create([
            'gym_id' => CurrentGym::require(),
            'branch_id' => $branchId,
            'member_id' => $member->id,
            'check_in_at' => now(),
            'method' => 'qr_scan',
            'verified_by_user_id' => $request->user()->id,
            'notes' => $isOverride ? "Override ({$eligibility['reason']}): {$reasonNote}" : null,
        ]);

        if ($isOverride) {
            AuditLog::record('attendance.override', [
                'member_id' => $member->id,
                'branch_id' => $branchId,
                'reason' => $eligibility['reason'],
                'reason_note' => $reasonNote,
                'log_id' => $log->id,
            ], $branchId);
        }

        return response()->json([
            'success' => true,
            'action' => 'checked_in',
            'message' => __('messages.checkin_recorded'),
            'log' => $log->load('member'),
            'member' => $member,
            'plan_name' => $activeMembership?->plan?->name ?? 'No Plan',
            'is_expired' => $isExpired,
            'is_frozen' => $isFrozen,
            'remaining_days' => $remainingDays,
            'outstanding_balance' => (float) $member->outstanding_balance,
            'needs_photo_check' => $needsPhotoCheck,
            'result' => CheckInDesk::result($member, $eligibility, $log, false, $needsPhotoCheck),
        ], 201);
    }

    public function checkOut(Request $request, int $id)
    {
        $log = AttendanceLog::findOrFail($id);

        if ($log->check_out_at) {
            return response()->json(['message' => 'Member has already checked out.', 'log' => $log]);
        }

        $log->update(['check_out_at' => now()]);

        return response()->json(['message' => 'Check-out recorded successfully.', 'log' => $log->fresh('member')]);
    }

    public function todayStats(Request $request)
    {
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();

        $query = AttendanceLog::whereOnDate('check_in_at', now()->toDateString());
        if ($branchId) {
            $query->where('branch_id', $branchId);
        }

        $totalToday = (clone $query)->count();
        $currentlyInside = (clone $query)->whereNull('check_out_at')->count();

        // Method Breakdown
        $qrSelfCount = (clone $query)->where('method', 'qr_self_check_in')->count();
        $qrScanCount = (clone $query)->where('method', 'qr_scan')->count();
        $manualCount = (clone $query)->whereIn('method', ['front_desk', 'manual', 'biometric'])->count();

        // Morning (before 12 PM) vs Evening (after 12 PM)
        $morningCount = (clone $query)->whereTime('check_in_at', '<', '12:00:00')->count();
        $eveningCount = (clone $query)->whereTime('check_in_at', '>=', '12:00:00')->count();

        return response()->json([
            'total_check_ins' => $totalToday,
            'currently_inside' => $currentlyInside,
            'qr_self_check_ins' => $qrSelfCount,
            'qr_scan_check_ins' => $qrScanCount,
            'manual_check_ins' => $manualCount,
            'morning_check_ins' => $morningCount,
            'evening_check_ins' => $eveningCount,
            'date' => now()->toDateString(),
        ]);
    }
}
