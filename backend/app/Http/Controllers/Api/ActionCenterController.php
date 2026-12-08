<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActionItem;
use App\Models\AttendanceLog;
use App\Models\Lead;
use App\Models\Member;
use App\Models\MemberMembership;
use App\Models\ProductBatch;
use App\Models\PtSession;
use App\Models\SupportTicket;
use App\Models\User;
use App\Services\ReminderService;
use App\Support\CurrentBranch;
use App\Support\CurrentGym;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActionCenterController extends Controller
{
    public function __construct(protected ReminderService $reminders) {}

    /**
     * Get aggregated active triage stream and assigned action items.
     */
    public function index(Request $request)
    {
        $gymId = CurrentGym::require();
        $branchId = $request->query('branch_id') ?: CurrentBranch::id();
        $now = Carbon::now();

        // 1. Fetch persistent action items stored in DB
        $dbItemsQuery = ActionItem::with(['assignee:id,name,role', 'resolver:id,name', 'branch:id,name'])
            ->where('gym_id', $gymId);

        if ($branchId) {
            $dbItemsQuery->where(function ($q) use ($branchId) {
                $q->where('branch_id', $branchId)->orWhereNull('branch_id');
            });
        }

        if ($request->filled('status')) {
            $dbItemsQuery->where('status', $request->query('status'));
        }

        if ($request->filled('severity')) {
            $dbItemsQuery->where('severity', $request->query('severity'));
        }

        if ($request->filled('category')) {
            $cat = $request->query('category');
            $typeMap = [
                'fees' => ['dues_overdue', 'overdue_payment'],
                'expiring' => ['expiring_membership', 'expired_membership'],
                'absent' => ['absent_member'],
                'leads' => ['lead_followup', 'uncontacted_lead'],
            ];
            if (isset($typeMap[$cat])) {
                $dbItemsQuery->whereIn('type', $typeMap[$cat]);
            }
        }

        $items = $dbItemsQuery->latest('id')->paginate(30);

        // 2. Real-time Live Triage Radar (Computed live checks across gym operations)
        // Check A: Members expiring in next 7 days
        $expiringCount = MemberMembership::where('gym_id', $gymId)
            ->where('status', 'active')
            ->whereBetween('end_date', [$now->toDateString(), $now->copy()->addDays(7)->toDateString()])
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->count();

        // Check B: Members with open invoice or POS store dues > 0
        $overdueMembersCount = Member::where('gym_id', $gymId)
            ->when($branchId, fn($q) => $q->where('primary_branch_id', $branchId))
            ->where(function ($q) use ($branchId) {
                $q->whereHas('invoices', fn($iq) => $iq->where('status', '!=', 'cancelled')
                    ->where('balance_due', '>', 0)
                    ->when($branchId, fn($bq) => $bq->where('branch_id', $branchId)))
                    ->orWhereHas('posOrders', fn($pq) => $pq->whereNotIn('status', ['cancelled', 'refunded'])
                        ->where('balance_due', '>', 0)
                        ->when($branchId, fn($bq) => $bq->where('branch_id', $branchId)));
            })
            ->count();

        // Check C: Inactive members (Active membership but zero check-ins in last 10 days)
        $tenDaysAgo = $now->copy()->subDays(10)->toDateString();
        $activeMembersWithCheckins = AttendanceLog::where('gym_id', $gymId)
            ->whereOnDate('check_in_at', '>=', $tenDaysAgo)
            // Visitor passes have no member: a NULL in NOT IN (...) would match no one.
            ->whereNotNull('member_id')
            ->distinct()
            ->pluck('member_id');

        $inactiveMembersCount = Member::where('gym_id', $gymId)
            ->where('status', 'active')
            ->when($branchId, fn($q) => $q->where('primary_branch_id', $branchId))
            ->whereNotIn('id', $activeMembersWithCheckins)
            ->count();

        // Check D: Low stock products
        $lowStockCount = DB::table('products')
            ->join('product_branch_stocks', 'products.id', '=', 'product_branch_stocks.product_id')
            ->where('products.gym_id', $gymId)
            ->where('products.is_active', true)
            ->whereNull('products.deleted_at')
            ->when($branchId, fn($q) => $q->where('product_branch_stocks.branch_id', $branchId))
            ->whereColumn('product_branch_stocks.quantity', '<=', 'products.min_stock_alert')
            ->count();

        // Check E: Products expiring in 30 days
        $expiringProductsCount = ProductBatch::where('gym_id', $gymId)
            ->where('current_quantity', '>', 0)
            ->whereNotNull('expiry_date')
            ->whereOnDate('expiry_date', '<=', $now->copy()->addDays(30)->toDateString())
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->count();

        // Check F: Uncontacted leads older than 24h
        $uncontactedLeadsCount = Lead::where('gym_id', $gymId)
            ->where('status', 'new')
            ->where('created_at', '<=', $now->copy()->subHours(24))
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->count();

        // Check G: Unresolved support tickets
        $unresolvedTicketsCount = SupportTicket::where('gym_id', $gymId)
            ->whereIn('status', ['open', 'in_progress'])
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->count();

        // Check H: Pending PT sessions older than today
        $pendingPtSessionsCount = PtSession::where('gym_id', $gymId)
            ->where('status', 'scheduled')
            ->whereOnDate('session_date', '<', $now->toDateString())
            ->when($branchId, fn($q) => $q->where('branch_id', $branchId))
            ->count();

        $criticalCount = ($overdueMembersCount > 0 ? 1 : 0) + ($unresolvedTicketsCount > 0 ? 1 : 0) + ($lowStockCount > 0 ? 1 : 0);
        $warningCount = ($expiringCount > 0 ? 1 : 0) + ($inactiveMembersCount > 0 ? 1 : 0) + ($uncontactedLeadsCount > 0 ? 1 : 0);

        return response()->json([
            'items' => $items,
            'attributed_revenue_7d' => $this->reminders->attributedRevenue7d($gymId, $branchId ? (int) $branchId : null),
            'radar' => [
                'expiring_memberships' => $expiringCount,
                'overdue_payments' => $overdueMembersCount,
                'inactive_members_10d' => $inactiveMembersCount,
                'low_stock_items' => $lowStockCount,
                'expiring_products_30d' => $expiringProductsCount,
                'uncontacted_leads_24h' => $uncontactedLeadsCount,
                'unresolved_tickets' => $unresolvedTicketsCount,
                'pending_pt_sessions' => $pendingPtSessionsCount,
                'critical_categories' => $criticalCount,
                'warning_categories' => $warningCount,
            ]
        ]);
    }

    /**
     * Create an action item.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'branch_id' => 'nullable|exists:branches,id',
            'type' => 'required|string|max:60',
            'severity' => 'required|in:critical,warning,info',
            'title' => 'required|string|max:200',
            'description' => 'nullable|string',
            'reference_type' => 'nullable|string|max:50',
            'reference_id' => 'nullable|integer',
            'metadata' => 'nullable|array',
            'assigned_to_user_id' => 'nullable|exists:users,id',
            'due_date' => 'nullable|date',
        ]);

        $item = ActionItem::create([
            'gym_id' => CurrentGym::require(),
            'branch_id' => $validated['branch_id'] ?? CurrentBranch::id(),
            'type' => $validated['type'],
            'severity' => $validated['severity'],
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'reference_type' => $validated['reference_type'] ?? null,
            'reference_id' => $validated['reference_id'] ?? null,
            'metadata' => $validated['metadata'] ?? null,
            'assigned_to_user_id' => $validated['assigned_to_user_id'] ?? null,
            'status' => 'pending',
            'due_date' => $validated['due_date'] ?? null,
        ]);

        return response()->json([
            'message' => 'Action item logged successfully',
            'item' => $item->load(['assignee', 'branch']),
        ], 201);
    }

    /**
     * Assign staff to an action item.
     */
    public function assign(Request $request, $id)
    {
        $item = ActionItem::findOrFail($id);

        $validated = $request->validate([
            'assigned_to_user_id' => 'required|exists:users,id',
        ]);

        $item->update([
            'assigned_to_user_id' => $validated['assigned_to_user_id'],
            'status' => 'in_progress',
        ]);

        return response()->json([
            'message' => 'Staff assigned successfully',
            'item' => $item->fresh(['assignee', 'branch']),
        ]);
    }

    /**
     * Resolve an action item with resolution notes.
     */
    public function resolve(Request $request, $id)
    {
        $item = ActionItem::findOrFail($id);

        $validated = $request->validate([
            'resolution_notes' => 'required|string|max:500',
            'status' => 'nullable|in:resolved,dismissed',
        ]);

        $item->update([
            'status' => $validated['status'] ?? 'resolved',
            'resolution_notes' => $validated['resolution_notes'],
            'resolved_at' => now(),
            'resolved_by_user_id' => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Action item marked as resolved',
            'item' => $item->fresh(['assignee', 'resolver', 'branch']),
        ]);
    }

    /**
     * One-tap outcome on an Action Center item (Done | Later +1d | Wrong number).
     */
    public function quickOutcome(Request $request, $id)
    {
        $gymId = CurrentGym::require();
        $item = ActionItem::where('gym_id', $gymId)->findOrFail($id);

        $validated = $request->validate([
            'outcome' => ['required', 'string', 'in:done,later,wrong_number'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $outcome = $validated['outcome'];
        $now = now();

        if ($outcome === 'later') {
            $nextDue = ($item->due_date ? $item->due_date->copy() : now('Asia/Kolkata'))->addDay()->toDateString();
            $item->update([
                'due_date' => $nextDue,
                'resolution_notes' => $validated['notes'] ?? 'Deferred to tomorrow',
            ]);
        } elseif ($outcome === 'wrong_number') {
            $item->update([
                'status' => 'resolved',
                'resolution_notes' => $validated['notes'] ?? 'Wrong phone number',
                'resolved_at' => $now,
                'resolved_by_user_id' => $request->user()->id,
            ]);
        } else {
            $item->update([
                'status' => 'resolved',
                'resolution_notes' => $validated['notes'] ?? 'Marked done from Do list',
                'resolved_at' => $now,
                'resolved_by_user_id' => $request->user()->id,
            ]);
        }

        // Record corresponding reminder_sends row for reminder-related items
        $reminderMap = [
            'dues_overdue' => 'due_after',
            'overdue_payment' => 'due_after',
            'expiring_membership' => 'plan_ending',
            'expired_membership' => 'plan_ended',
            'absent_member' => 'absent',
            'birthday_today' => 'birthday',
        ];
        $memberId = $item->reference_type === 'member'
            ? (int) $item->reference_id
            : (int) ($item->metadata['member_id'] ?? 0);

        if ($memberId > 0 && isset($reminderMap[$item->type])) {
            $member = Member::where('gym_id', $gymId)->find($memberId);
            if ($member && empty($member->do_not_message) && !empty($member->phone)) {
                $status = match ($outcome) {
                    'done' => 'confirmed',
                    'later' => 'later',
                    'wrong_number' => 'wrong_number',
                };
                DB::table('reminder_sends')->insert([
                    'gym_id' => $gymId,
                    'branch_id' => $item->branch_id,
                    'member_id' => $member->id,
                    'rule_key' => $reminderMap[$item->type],
                    'phone' => $member->phone,
                    'language' => $member->language_preference ?: 'en',
                    'message' => $item->title,
                    'channel' => 'wa_link',
                    'status' => $status,
                    'action_item_id' => $item->id,
                    'sent_by_user_id' => $request->user()?->id,
                    'opened_at' => $now,
                    'confirmed_at' => $outcome === 'done' ? $now : null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
            if ($outcome === 'wrong_number' && $item->type !== 'fix_phone_number') {
                $this->reminders->createFixPhoneActionItem(
                    $gymId,
                    $item->branch_id,
                    $memberId,
                    $member ? $member->full_name : $item->title,
                    $member?->phone
                );
            }
        }

        return response()->json([
            'message' => 'Action outcome recorded',
            'item' => $item->fresh(['assignee', 'resolver', 'branch']),
        ]);
    }
}
