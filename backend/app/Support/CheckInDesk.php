<?php

namespace App\Support;

use App\Models\AttendanceLog;
use App\Models\Member;
use Illuminate\Support\Facades\Storage;

/**
 * Shared helpers for the front-desk check-in screens:
 * - resolve a scanned pass (rotating token or old static payload) to a member
 * - build one simple "result" block the desk card shows
 */
class CheckInDesk
{
    /**
     * @return array{member: ?Member, needs_photo_check: bool, error: ?string, status: int}
     */
    public static function resolvePass(string $payloadRaw, int $gymId): array
    {
        $payload = trim($payloadRaw);

        if (MemberPassToken::looksLikeToken($payload)) {
            $check = MemberPassToken::verify($payload);
            if (!$check['ok']) {
                return [
                    'member' => null,
                    'needs_photo_check' => false,
                    'error' => $check['error'] === 'expired'
                        ? 'Pass expired: ask the member to refresh the app.'
                        : 'This pass is not valid.',
                    'status' => 422,
                ];
            }
            if ($check['gym_id'] !== $gymId) {
                return ['member' => null, 'needs_photo_check' => false, 'error' => 'This pass is not valid.', 'status' => 422];
            }

            $member = Member::with(['activeMembership.plan', 'primaryBranch'])
                ->where('gym_id', $gymId)
                ->find($check['member_id']);

            return [
                'member' => $member,
                'needs_photo_check' => false,
                'error' => $member ? null : 'This pass is not valid.',
                'status' => $member ? 200 : 422,
            ];
        }

        // Old static pass: JSON {"id","code"}, "MEM:<code>", member code, phone or id.
        $code = $payload;
        $id = null;
        if (str_starts_with($payload, '{') && str_ends_with($payload, '}')) {
            $decoded = json_decode($payload, true) ?: [];
            $code = (string) ($decoded['code'] ?? '');
            $id = isset($decoded['id']) && is_numeric($decoded['id']) ? (int) $decoded['id'] : null;
        } elseif (str_starts_with($payload, 'MEM:')) {
            $code = substr($payload, 4);
        }

        $member = Member::with(['activeMembership.plan', 'primaryBranch'])
            ->where('gym_id', $gymId)
            ->where(function ($q) use ($code, $id) {
                $q->where('member_code', $code);
                if ($code !== '') {
                    $q->orWhere('phone', $code);
                }
                if ($id !== null) {
                    $q->orWhere('id', $id);
                } elseif (ctype_digit($code) && strlen($code) < 10) {
                    $q->orWhere('id', (int) $code);
                }
            })
            ->first();

        return [
            'member' => $member,
            'needs_photo_check' => $member !== null,
            'error' => $member ? null : 'Pass not recognised.',
            'status' => $member ? 200 : 404,
        ];
    }

    public static function photoUrl(Member $member): ?string
    {
        if (!empty($member->photo_path)) {
            return Storage::disk('public')->url($member->photo_path);
        }

        return $member->avatar_url ?: null;
    }

    /**
     * One simple block for the desk result card.
     * state: ok | warn (last day / dues) | blocked (expired, frozen, none) | inside (already checked in)
     *
     * @param array<string, mixed> $eligibility from Member::attendanceEligibility()
     */
    public static function result(Member $member, array $eligibility, ?AttendanceLog $log, bool $alreadyInside, bool $needsPhotoCheck = false): array
    {
        $membership = $eligibility['membership'] ?? null;
        $due = round((float) $member->outstanding_balance, 2);
        $daysLeft = (int) ($eligibility['remaining_days'] ?? 0);
        $lastDay = (bool) ($eligibility['valid'] ?? false) && $daysLeft === 0;

        if ($alreadyInside) {
            $state = 'inside';
        } elseif (!($eligibility['valid'] ?? false) && $log === null) {
            $state = 'blocked';
        } elseif ($lastDay || $due > 0) {
            $state = 'warn';
        } else {
            $state = 'ok';
        }

        return [
            'state' => $state,
            'member_id' => $member->id,
            'first_name' => $member->first_name,
            'full_name' => $member->full_name,
            'member_code' => $member->member_code,
            'photo_url' => self::photoUrl($member),
            'needs_photo_check' => $needsPhotoCheck,
            'plan_name' => $membership?->plan?->name,
            'end_date' => $membership?->end_date?->toDateString(),
            'days_left' => $daysLeft,
            'last_day' => $lastDay,
            'due' => $due,
            'reason' => $eligibility['reason'] ?? null,
            'message' => $eligibility['message'] ?? null,
            'log_id' => $log?->id,
            'check_in_time' => $log?->check_in_at?->format('H:i'),
        ];
    }
}
