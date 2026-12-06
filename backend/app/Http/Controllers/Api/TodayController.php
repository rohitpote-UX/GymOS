<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\User;
use App\Services\BusinessSnapshotService;
use App\Services\CashSummaryService;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class TodayController extends Controller
{
    public function __invoke(Request $request, CashSummaryService $cashSummaryService)
    {
        /** @var User $user */
        $user = $request->user();
        $gymId = CurrentGym::require();
        $branchId = CurrentBranch::require();
        $today = now()->toDateString();

        $limit = min(20, max(1, (int) $request->query('limit', 5)));
        $cacheKey = "today:{$gymId}:{$branchId}:{$user->id}:{$today}:{$limit}";

        $payload = Cache::remember($cacheKey, 30, function () use ($user, $gymId, $branchId, $today, $limit, $cashSummaryService) {
            $hasPerm = static function (string $perm) use ($user): bool {
                if ($user->isSuperAdmin() || $user->isOwner()) {
                    return true;
                }
                if (is_array($user->permissions) && count($user->permissions) > 0) {
                    return in_array('*', $user->permissions, true) || in_array($perm, $user->permissions, true);
                }
                return $user->hasPermission($perm);
            };

            $canViewMoney = $hasPerm('payments.view');
            $money = [
                'visible' => $canViewMoney,
                'in_total' => 0.0,
                'by_method' => [
                    'cash' => 0.0,
                    'upi' => 0.0,
                    'card' => 0.0,
                    'bank_transfer' => 0.0,
                    'online' => 0.0,
                    'other' => 0.0,
                ],
                'out_total' => 0.0,
                'expected_cash' => 0.0,
            ];

            if ($canViewMoney) {
                $summary = $cashSummaryService->forDay($branchId, $today);
                $inMethods = $summary['in']['by_method'] ?? [];
                $money['in_total'] = (float) ($summary['in']['total'] ?? 0);
                $money['out_total'] = (float) ($summary['out']['total'] ?? 0);
                $money['expected_cash'] = (float) ($summary['net']['by_method']['cash'] ?? 0);
                $money['by_method'] = [
                    'cash' => (float) ($inMethods['cash'] ?? 0),
                    'upi' => (float) ($inMethods['upi'] ?? 0),
                    'card' => (float) ($inMethods['card'] ?? 0),
                    'bank_transfer' => (float) ($inMethods['bank_transfer'] ?? 0),
                    'online' => (float) ($inMethods['online'] ?? 0),
                    'other' => (float) ($inMethods['other'] ?? 0),
                ];
            }

            $isTrainer = $user->role === User::ROLE_TRAINER;
            $canViewLeads = !$isTrainer && $hasPerm('leads.view');

            $bindings = [
                $gymId,
                $gymId,
                $gymId,
                $gymId,
                $branchId,
                $today,
                $gymId,
                $branchId,
                $today,
                $gymId,
                $branchId,
            ];

            $roleSql = '';
            if ($isTrainer) {
                $roleSql .= " AND action_items.type IN ('absent_member', 'expiring_membership', 'birthday_today')";
                $roleSql .= ' AND m.assigned_trainer_id = ?';
                $bindings[] = $user->id;
            } elseif (!$canViewLeads) {
                $roleSql .= " AND action_items.type NOT IN ('lead_followup', 'uncontacted_lead')";
            }

            $bindings[] = $limit;

            $sql = "
                SELECT
                    action_items.id,
                    action_items.type,
                    action_items.severity,
                    action_items.title,
                    action_items.reference_type,
                    action_items.due_date,
                    action_items.metadata,
                    m.id AS joined_member_id,
                    m.member_code AS joined_member_code,
                    m.first_name AS joined_first_name,
                    m.last_name AS joined_last_name,
                    m.phone AS joined_member_phone,
                    l.name AS joined_lead_name,
                    l.phone AS joined_lead_phone,
                    prod.name AS joined_product_name,
                    COUNT(*) OVER() AS work_total,
                    (SELECT COUNT(*) FROM members WHERE gym_id = ? AND deleted_at IS NULL) AS members_count,
                    (SELECT COUNT(*) FROM membership_plans WHERE gym_id = ? AND deleted_at IS NULL) AS plans_count,
                    (SELECT COUNT(*) FROM gym_qr_codes WHERE gym_id = ? AND is_active = 1) AS qr_count,
                    (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND branch_id = ? AND DATE(check_in_at) = ?) AS checkins_today,
                    (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND branch_id = ? AND DATE(check_in_at) = ? AND check_out_at IS NULL) AS inside_now
                FROM action_items
                LEFT JOIN member_memberships mm ON action_items.reference_type = 'member_membership' AND mm.id = action_items.reference_id
                LEFT JOIN invoices inv ON action_items.reference_type = 'invoice' AND inv.id = action_items.reference_id
                LEFT JOIN pos_orders po ON action_items.reference_type = 'pos_order' AND po.id = action_items.reference_id
                LEFT JOIN leads l ON action_items.reference_type = 'lead' AND l.id = action_items.reference_id
                LEFT JOIN products prod ON action_items.reference_type = 'product' AND prod.id = action_items.reference_id
                LEFT JOIN members m ON m.gym_id = action_items.gym_id AND m.id = COALESCE(
                    mm.member_id,
                    inv.member_id,
                    po.member_id,
                    CASE WHEN action_items.reference_type = 'member' THEN action_items.reference_id ELSE NULL END
                )
                WHERE action_items.gym_id = ?
                  AND action_items.status = 'pending'
                  AND (action_items.branch_id = ? OR action_items.branch_id IS NULL)
                  {$roleSql}
                ORDER BY
                    CASE action_items.severity WHEN 'critical' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END ASC,
                    action_items.due_date ASC,
                    action_items.id ASC
                LIMIT ?
            ";

            $rows = DB::select($sql, $bindings);

            if ($rows === []) {
                $stats = DB::selectOne(
                    'SELECT
                        (SELECT COUNT(*) FROM members WHERE gym_id = ? AND deleted_at IS NULL) AS members_count,
                        (SELECT COUNT(*) FROM membership_plans WHERE gym_id = ? AND deleted_at IS NULL) AS plans_count,
                        (SELECT COUNT(*) FROM gym_qr_codes WHERE gym_id = ? AND is_active = 1) AS qr_count,
                        (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND branch_id = ? AND DATE(check_in_at) = ?) AS checkins_today,
                        (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND branch_id = ? AND DATE(check_in_at) = ? AND check_out_at IS NULL) AS inside_now',
                    [$gymId, $gymId, $gymId, $gymId, $branchId, $today, $gymId, $branchId, $today]
                );
            } else {
                $stats = $rows[0];
            }

            $membersCount = (int) ($stats->members_count ?? 0);
            $plansCount = (int) ($stats->plans_count ?? 0);
            $qrCount = (int) ($stats->qr_count ?? 0);
            $newGym = $membersCount === 0;

            $work = [];
            $workTotal = $newGym || $rows === [] ? 0 : (int) ($rows[0]->work_total ?? count($rows));

            if (!$newGym) {
                foreach ($rows as $row) {
                    $meta = is_string($row->metadata) ? (json_decode($row->metadata, true) ?: []) : (is_array($row->metadata) ? $row->metadata : []);
                    $type = (string) $row->type;
                    $isStock = in_array($type, ['low_stock', 'expiring_product'], true) || $row->reference_type === 'product';
                    $isLead = in_array($type, ['lead_followup', 'uncontacted_lead'], true) || $row->reference_type === 'lead';

                    $memberName = trim((string) (($row->joined_first_name ?? '') . ' ' . ($row->joined_last_name ?? '')));
                    if ($memberName === '') {
                        if ($isLead) {
                            $memberName = trim((string) ($row->joined_lead_name ?: explode(':', explode('—', (string) $row->title)[0])[0]));
                        } elseif ($isStock) {
                            $memberName = trim((string) ($row->joined_product_name ?: $row->title));
                        } else {
                            $memberName = trim((string) explode('—', (string) $row->title)[0]);
                        }
                    }

                    $dateVal = $meta['due_date'] ?? $meta['end_date'] ?? $meta['followup_date'] ?? ($row->due_date ? substr((string) $row->due_date, 0, 10) : null);

                    $work[] = [
                        'id' => (int) $row->id,
                        'type' => $type,
                        'severity' => (string) $row->severity,
                        'title' => (string) $row->title,
                        'subject_kind' => $isStock ? 'stock' : ($isLead ? 'lead' : ($row->joined_member_id ? 'member' : 'other')),
                        'member_id' => $row->joined_member_id ? (int) $row->joined_member_id : (isset($meta['member_id']) ? (int) $meta['member_id'] : null),
                        'member_code' => $row->joined_member_code ?: null,
                        'member_name' => $memberName,
                        'phone' => $row->joined_member_phone ?? $row->joined_lead_phone ?? ($meta['phone'] ?? null),
                        'amount' => isset($meta['amount']) ? (float) $meta['amount'] : null,
                        'date' => $dateVal,
                        'action' => self::actionForType($type),
                    ];
                }
            }

            return [
                'date' => $today,
                'money' => $money,
                'inside_now' => (int) ($stats->inside_now ?? 0),
                'checkins_today' => (int) ($stats->checkins_today ?? 0),
                'work' => $work,
                'work_total' => $workTotal,
                'new_gym' => $newGym,
                'setup' => [
                    'plans' => $plansCount,
                    'members' => $membersCount,
                    'qr' => $qrCount,
                ],
            ];
        });

        return response()->json($payload);
    }

    private static function actionForType(string $type): string
    {
        return match ($type) {
            'dues_overdue', 'overdue_payment' => 'take_fee',
            'expiring_membership', 'expired_membership' => 'renew',
            'absent_member' => 'call',
            'birthday_today' => 'remind',
            'lead_followup', 'uncontacted_lead' => 'call',
            default => 'open',
        };
    }

    public function business(Request $request, BusinessSnapshotService $snapshotService)
    {
        /** @var User $user */
        $user = $request->user();
        $gym = CurrentGym::get() ?? $user->gym;
        $isOwner = $user->isOwner() || $user->isSuperAdmin();

        $rawBranch = $request->query('branch_id');
        if ($rawBranch === null && !$isOwner) {
            $rawBranch = $request->header('X-Branch-ID');
        } elseif ($rawBranch === null && $request->header('X-Branch-ID')) {
            $rawBranch = $request->header('X-Branch-ID');
        }

        if ($rawBranch === 'all') {
            $branchId = $isOwner ? null : ($user->primary_branch_id ? (int) $user->primary_branch_id : null);
        } elseif ($rawBranch !== null && $rawBranch !== '') {
            $candidate = (int) $rawBranch;
            $branch = Branch::where('id', $candidate)->where('gym_id', $gym->id)->first();
            if (!$branch) {
                return response()->json(['message' => 'Specified branch not found for this gym.'], 404);
            }
            if (!$isOwner) {
                $hasAccess = $user->primary_branch_id === $candidate
                    || $user->branches()->where('branches.id', $candidate)->exists();
                if (!$hasAccess) {
                    return response()->json(['message' => 'You do not have access to this branch.'], 403);
                }
            }
            $branchId = $candidate;
        } else {
            $branchId = $user->primary_branch_id ? (int) $user->primary_branch_id : null;
        }

        CurrentBranch::set($branchId);

        $branchKey = $branchId === null ? 'all' : (string) $branchId;
        $today = now('Asia/Kolkata')->toDateString();
        $cacheKey = "today_business:{$gym->id}:{$branchKey}:" . ($isOwner ? '1' : '0') . ":{$today}";

        $payload = Cache::remember($cacheKey, 60, fn () => $snapshotService->build($gym, $branchId, $isOwner));

        return response()->json($payload);
    }
}
