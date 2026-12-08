<?php

namespace App\Services;

use App\Models\Branch;
use App\Models\Gym;
use App\Models\Lead;
use App\Models\MemberMembership;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class BusinessSnapshotService
{
    public function __construct(
        private CashSummaryService $cashSummaryService,
        private FinanceService $financeService,
    ) {}

    /**
     * Build owner/manager Today Business Snapshot for a gym & optional branch.
     *
     * Key definitions:
     * - profit = month.collections + month.store_profit - month.expenses (Approx. profit).
     * - collections_last_month_same_days = last month day 1 to min(today->day, lastMonthEnd->day).
     * - active = distinct members with a membership valid today via isValidOn rules (start_date <= today <= end_date & status = active), NOT members.status.
     * - renewal_rate_30d = % of memberships ending in the last 30 days whose member has a newer non-cancelled membership starting within 15 days of that end; null if < 5 ended.
     * - store = { enabled: false } when pos_inventory module is off.
     * - branches = populated only for gym owner when active branches > 1 (omits branch profit cleanly).
     */
    public function build(Gym $gym, ?int $branchId, bool $isOwner): array
    {
        $now = Carbon::now('Asia/Kolkata');
        $today = $now->toDateString();
        $yesterday = $now->copy()->subDay()->toDateString();
        $monthStart = $now->copy()->startOfMonth()->toDateString();

        $lastMonthStartObj = $now->copy()->subMonthNoOverflow()->startOfMonth();
        $lastMonthEndObj = $lastMonthStartObj->copy()->endOfMonth();
        $lastMonthStart = $lastMonthStartObj->toDateString();
        $lastMonthEnd = $lastMonthEndObj->toDateString();
        $lastMonthSameDaysEnd = $lastMonthStartObj->copy()
            ->day(min($now->day, $lastMonthEndObj->day))
            ->toDateString();

        $sameDayLastWeek = $now->copy()->subDays(7)->toDateString();
        $thirtyDaysAgo = $now->copy()->subDays(29)->toDateString(); // 30 inclusive bars including today
        $endedCutoff30d = $now->copy()->subDays(30)->toDateString();
        $sevenDaysAhead = $now->copy()->addDays(7)->toDateString();

        $gymId = (int) $gym->id;
        $posEnabled = $gym->hasModule('pos_inventory');

        // 1. Today money (CashSummaryService::forDay when single branch; gym-wide aggregate when branch_id = all)
        $todayMoney = $this->computeTodayMoney($gymId, $branchId, $today);

        // 2. Payments curve covering max([lastMonthStart, thirtyDaysAgo] .. today) in 1 grouped query
        $curveStart = $lastMonthStart < $thirtyDaysAgo ? $lastMonthStart : $thirtyDaysAgo;
        $paymentDailyRows = DB::table('payments')
            ->where('gym_id', $gymId)
            ->where('status', 'completed')
            ->where('type', 'payment')
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->whereOnDate('payment_date', '>=', $curveStart)
            ->whereOnDate('payment_date', '<=', $today)
            ->selectRaw('DATE(payment_date) as day_key, SUM(amount) as total')
            ->groupByRaw('DATE(payment_date)')
            ->get();

        $dailyPaymentsMap = [];
        $monthCollections = 0.0;
        $lastMonthSameDays = 0.0;
        $lastMonthTotal = 0.0;

        foreach ($paymentDailyRows as $row) {
            $d = substr((string) $row->day_key, 0, 10);
            $amt = (float) $row->total;
            $dailyPaymentsMap[$d] = round(($dailyPaymentsMap[$d] ?? 0.0) + $amt, 2);

            if ($d >= $monthStart && $d <= $today) {
                $monthCollections += $amt;
            }
            if ($d >= $lastMonthStart && $d <= $lastMonthSameDaysEnd) {
                $lastMonthSameDays += $amt;
            }
            if ($d >= $lastMonthStart && $d <= $lastMonthEnd) {
                $lastMonthTotal += $amt;
            }
        }

        $monthCollections = round($monthCollections, 2);
        $lastMonthSameDays = round($lastMonthSameDays, 2);
        $lastMonthTotal = round($lastMonthTotal, 2);

        $trend30d = [];
        for ($i = 29; $i >= 0; $i--) {
            $d = $now->copy()->subDays($i)->toDateString();
            $trend30d[] = [
                'date' => $d,
                'collections' => round($dailyPaymentsMap[$d] ?? 0.0, 2),
            ];
        }

        // 3. Combined scalar query: expenses, POS sales/cost, overdue udhar, same-day-last-week IN, pending work
        $branchCondPayments = $branchId ? 'AND branch_id = ?' : '';
        $branchCondOrders = $branchId ? 'AND pos_orders.branch_id = ?' : '';
        $branchCondExpenses = $branchId ? 'AND branch_id = ?' : '';
        $branchCondInvoices = $branchId ? 'AND branch_id = ?' : '';
        $branchCondVisitor = $branchId ? 'AND branch_id = ?' : '';
        $branchCondAction = $branchId ? 'AND (branch_id = ? OR branch_id IS NULL)' : '';

        $scalarBindings = array_merge(
            [$gymId, $monthStart, $today], $branchId ? [$branchId] : [],
            [$gymId, $monthStart, $today], $branchId ? [$branchId] : [],
            [$gymId, $monthStart, $today], $branchId ? [$branchId] : [],
            [$gymId, $today], $branchId ? [$branchId] : [],
            [$gymId, $today], $branchId ? [$branchId] : [],
            [$gymId, $sameDayLastWeek], $branchId ? [$branchId] : [],
            [$gymId, $sameDayLastWeek], $branchId ? [$branchId] : [],
            [$gymId, $sameDayLastWeek, $sameDayLastWeek], $branchId ? [$branchId] : [],
            [$gymId], $branchId ? [$branchId] : [],
        );

        $financeScalars = DB::selectOne("
            SELECT
                (SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE gym_id = ? AND deleted_at IS NULL AND DATE(expense_date) >= ? AND DATE(expense_date) <= ? {$branchCondExpenses}) AS expenses_month,
                (SELECT COALESCE(SUM(total_amount), 0) FROM pos_orders WHERE gym_id = ? AND status != 'cancelled' AND DATE(order_date) >= ? AND DATE(order_date) <= ? {$branchCondOrders}) AS store_sales_month,
                (SELECT COALESCE(SUM(pos_order_items.quantity * pos_order_items.unit_cost_at_sale), 0) FROM pos_order_items INNER JOIN pos_orders ON pos_orders.id = pos_order_items.pos_order_id WHERE pos_orders.gym_id = ? AND pos_orders.status != 'cancelled' AND DATE(pos_orders.order_date) >= ? AND DATE(pos_orders.order_date) <= ? {$branchCondOrders}) AS store_cost_month,
                (SELECT COALESCE(SUM(total_amount), 0) FROM pos_orders WHERE gym_id = ? AND status != 'cancelled' AND DATE(order_date) = ? {$branchCondOrders}) AS store_sales_today,
                (SELECT COALESCE(SUM(balance_due), 0) FROM invoices WHERE gym_id = ? AND deleted_at IS NULL AND status != 'cancelled' AND balance_due > 0 AND DATE(due_date) < ? {$branchCondInvoices}) AS udhar_overdue,
                (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE gym_id = ? AND status = 'completed' AND type = 'payment' AND DATE(payment_date) = ? {$branchCondPayments}) AS lw_payments_in,
                (SELECT COALESCE(SUM(paid_amount), 0) FROM pos_orders WHERE gym_id = ? AND status != 'cancelled' AND paid_amount > 0 AND DATE(order_date) = ? {$branchCondOrders}) AS lw_pos_in,
                (SELECT COALESCE(SUM(total_amount), 0) FROM visitor_passes WHERE gym_id = ? AND payment_status = 'paid' AND (DATE(check_in_at) = ? OR (check_in_at IS NULL AND DATE(valid_on) = ?)) {$branchCondVisitor}) AS lw_visitor_in,
                (SELECT COUNT(*) FROM action_items WHERE gym_id = ? AND status = 'pending' {$branchCondAction}) AS pending_calls
        ", $scalarBindings);

        $expensesMonth = round((float) ($financeScalars->expenses_month ?? 0), 2);
        $storeSales = $posEnabled ? round((float) ($financeScalars->store_sales_month ?? 0), 2) : 0.0;
        $storeCost = $posEnabled ? round((float) ($financeScalars->store_cost_month ?? 0), 2) : 0.0;
        $storeProfit = round($storeSales - $storeCost, 2);
        $profit = round($monthCollections + $storeProfit - $expensesMonth, 2);

        $dues = $this->financeService->gymDues($branchId);
        $udharOverdue = round((float) ($financeScalars->udhar_overdue ?? 0), 2);

        $lastWeekIn = round(
            (float) ($financeScalars->lw_payments_in ?? 0)
            + (float) ($financeScalars->lw_pos_in ?? 0)
            + (float) ($financeScalars->lw_visitor_in ?? 0),
            2
        );
        $todayIn = $todayMoney['in'];
        $vsLastWeekPct = $lastWeekIn > 0
            ? round((($todayIn - $lastWeekIn) / $lastWeekIn) * 100, 1)
            : null;

        // 4. Member & attendance scalar metrics + 30-day renewal cohort
        $memberBranchSql = $branchId ? 'AND primary_branch_id = ?' : '';
        $mmBranchSql = $branchId ? 'AND branch_id = ?' : '';
        $attBranchSql = $branchId ? 'AND branch_id = ?' : '';

        $memberScalars = DB::selectOne(
            "SELECT
                (SELECT COUNT(DISTINCT member_id) FROM member_memberships WHERE gym_id = ? AND status = 'active' AND DATE(start_date) <= ? AND DATE(end_date) >= ? {$mmBranchSql}) AS active_members,
                (SELECT COUNT(*) FROM members WHERE gym_id = ? AND deleted_at IS NULL AND DATE(joined_date) >= ? AND DATE(joined_date) <= ? {$memberBranchSql}) AS new_this_month,
                (SELECT COUNT(DISTINCT member_id) FROM member_memberships WHERE gym_id = ? AND status = 'active' AND DATE(start_date) <= ? AND DATE(end_date) >= ? AND DATE(end_date) <= ? {$mmBranchSql}) AS ending_7d,
                (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND DATE(check_in_at) = ? {$attBranchSql}) AS visits_today,
                (SELECT COUNT(*) FROM attendance_logs WHERE user_id IS NULL AND gym_id = ? AND DATE(check_in_at) >= ? AND DATE(check_in_at) <= ? {$attBranchSql}) AS visits_30d",
            array_merge(
                [$gymId, $today, $today], $branchId ? [$branchId] : [],
                [$gymId, $monthStart, $today], $branchId ? [$branchId] : [],
                [$gymId, $today, $today, $sevenDaysAhead], $branchId ? [$branchId] : [],
                [$gymId, $today], $branchId ? [$branchId] : [],
                [$gymId, $thirtyDaysAgo, $today], $branchId ? [$branchId] : [],
            )
        );

        [$renewalRate30d, $expiredNotRenewed] = $this->computeRenewals30d(
            $gymId,
            $branchId,
            $endedCutoff30d,
            $yesterday,
            $today
        );

        // 5. Growth leads for this month
        $leads = Lead::where('gym_id', $gymId)
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->whereBetween('created_at', [$monthStart . ' 00:00:00', $today . ' 23:59:59'])
            ->get(['id', 'status', 'trial_date', 'trial_status']);

        $enquiriesMonth = $leads->count();
        $trialsMonth = $leads->filter(
            fn (Lead $l) => $l->status === 'trial_booked' || $l->trial_date !== null || $l->trial_status === 'completed'
        )->count();
        $convertedMonth = $leads->where('status', 'converted')->count();
        $conversionPct = $enquiriesMonth > 0 ? round(($convertedMonth / $enquiriesMonth) * 100, 1) : 0.0;

        // 6. Store health block (only when pos_inventory active)
        $storeBlock = ['enabled' => false];
        if ($posEnabled) {
            $storeCounters = DB::selectOne(
                "SELECT
                    (SELECT COUNT(*) FROM product_branch_stocks INNER JOIN products ON products.id = product_branch_stocks.product_id WHERE products.gym_id = ? AND products.deleted_at IS NULL AND product_branch_stocks.quantity <= products.min_stock_alert " . ($branchId ? 'AND product_branch_stocks.branch_id = ?' : '') . ") AS low_stock,
                    (SELECT COUNT(*) FROM product_batches WHERE gym_id = ? AND current_quantity > 0 AND expiry_date IS NOT NULL AND DATE(expiry_date) <= ? " . ($branchId ? 'AND branch_id = ?' : '') . ') AS expiring_30d',
                array_merge(
                    [$gymId], $branchId ? [$branchId] : [],
                    [$gymId, $now->copy()->addDays(30)->toDateString()], $branchId ? [$branchId] : []
                )
            );
            $storeBlock = [
                'enabled' => true,
                'sales_today' => round((float) ($financeScalars->store_sales_today ?? 0), 2),
                'low_stock' => (int) ($storeCounters->low_stock ?? 0),
                'expiring_30d' => (int) ($storeCounters->expiring_30d ?? 0),
            ];
        }

        // 7. Multi-branch breakdown for owner only (grouped queries, omits branch profit)
        $branchesBlock = $isOwner ? $this->computeBranches($gymId, $monthStart, $today) : [];

        // 8. Headline severity tone & params
        $pendingCalls = (int) ($financeScalars->pending_calls ?? 0);
        $isAlert = ($monthCollections > 0 && $udharOverdue > ($monthCollections * 0.20))
            || ($monthCollections <= 0 && $udharOverdue > 0)
            || ($renewalRate30d !== null && $renewalRate30d < 60.0);
        $isWatch = !$isAlert && $lastMonthSameDays > 0 && $monthCollections < ($lastMonthSameDays * 0.90);
        $tone = $isAlert ? 'alert' : ($isWatch ? 'watch' : 'good');

        return [
            'as_of' => $now->toIso8601String(),
            'today' => [
                'in' => $todayIn,
                'out' => $todayMoney['out'],
                'expected_cash' => $todayMoney['expected_cash'],
                'vs_same_day_last_week_pct' => $vsLastWeekPct,
                'by_method' => $todayMoney['by_method'],
            ],
            'month' => [
                'collections' => $monthCollections,
                'collections_last_month_same_days' => $lastMonthSameDays,
                'collections_last_month_total' => $lastMonthTotal,
                'expenses' => $expensesMonth,
                'store_sales' => $storeSales,
                'store_cost' => $storeCost,
                'store_profit' => $storeProfit,
                'profit' => $profit,
                'udhar' => [
                    'membership' => $dues['membership'],
                    'store' => $dues['store'],
                    'total' => $dues['total'],
                    'overdue' => $udharOverdue,
                ],
            ],
            'members' => [
                'active' => (int) ($memberScalars->active_members ?? 0),
                'new_this_month' => (int) ($memberScalars->new_this_month ?? 0),
                'ending_7_days' => (int) ($memberScalars->ending_7d ?? 0),
                'expired_30_days_not_renewed' => $expiredNotRenewed,
                'renewal_rate_30d' => $renewalRate30d,
                'visits_today' => (int) ($memberScalars->visits_today ?? 0),
                'avg_daily_visits_30d' => (int) round(((int) ($memberScalars->visits_30d ?? 0)) / 30),
            ],
            'growth' => [
                'enquiries_month' => $enquiriesMonth,
                'trials_month' => $trialsMonth,
                'converted_month' => $convertedMonth,
                'conversion_pct' => $conversionPct,
            ],
            'store' => $storeBlock,
            'trend_30d' => $trend30d,
            'branches' => $branchesBlock,
            'headline' => [
                'tone' => $tone,
                'key' => "today.headline.{$tone}",
                'params' => [
                    'amount' => $todayIn,
                    'calls' => $pendingCalls,
                    'udhar' => $dues['total'],
                ],
            ],
        ];
    }

    private function computeTodayMoney(int $gymId, ?int $branchId, string $today): array
    {
        $methods = array_fill_keys(CashSummaryService::METHODS, 0.0);

        if ($branchId !== null) {
            $summary = $this->cashSummaryService->forDay($branchId, $today);
            $rawIn = $summary['in']['by_method'] ?? [];
            foreach (CashSummaryService::METHODS as $m) {
                $methods[$m] = round((float) ($rawIn[$m] ?? 0), 2);
            }
            return [
                'in' => round((float) ($summary['in']['total'] ?? 0), 2),
                'out' => round((float) ($summary['out']['total'] ?? 0), 2),
                'expected_cash' => round((float) ($summary['net']['by_method']['cash'] ?? 0), 2),
                'by_method' => $methods,
            ];
        }

        // All-branches owner summary in 2 queries across IN & OUT sources
        $inRows = DB::select(
            "SELECT method, SUM(total) as total FROM (
                SELECT LOWER(COALESCE(payment_method, 'other')) as method, SUM(amount) as total FROM payments WHERE gym_id = ? AND DATE(payment_date) = ? AND status = 'completed' AND type = 'payment' GROUP BY payment_method
                UNION ALL
                SELECT LOWER(COALESCE(payment_method, 'other')) as method, SUM(paid_amount) as total FROM pos_orders WHERE gym_id = ? AND DATE(order_date) = ? AND status != 'cancelled' AND paid_amount > 0 GROUP BY payment_method
                UNION ALL
                SELECT LOWER(COALESCE(payment_method, 'other')) as method, SUM(total_amount) as total FROM visitor_passes WHERE gym_id = ? AND payment_status = 'paid' AND (DATE(check_in_at) = ? OR (check_in_at IS NULL AND DATE(valid_on) = ?)) GROUP BY payment_method
            ) t GROUP BY method",
            [$gymId, $today, $gymId, $today, $gymId, $today, $today]
        );

        foreach ($inRows as $row) {
            $k = $row->method === 'razorpay' ? 'online' : (in_array($row->method, CashSummaryService::METHODS, true) ? $row->method : 'other');
            $methods[$k] = round($methods[$k] + (float) $row->total, 2);
        }

        $outRows = DB::select(
            "SELECT method, SUM(total) as total FROM (
                SELECT LOWER(COALESCE(payment_method, 'other')) as method, SUM(amount) as total FROM payments WHERE gym_id = ? AND DATE(payment_date) = ? AND status = 'completed' AND type = 'refund' GROUP BY payment_method
                UNION ALL
                SELECT LOWER(COALESCE(payment_mode, 'other')) as method, SUM(amount) as total FROM pos_refunds WHERE gym_id = ? AND DATE(refund_date) = ? GROUP BY payment_mode
                UNION ALL
                SELECT LOWER(COALESCE(payment_mode, 'other')) as method, SUM(amount) as total FROM expenses WHERE gym_id = ? AND deleted_at IS NULL AND DATE(expense_date) = ? GROUP BY payment_mode
                UNION ALL
                SELECT LOWER(COALESCE(payment_mode, 'other')) as method, SUM(amount) as total FROM supplier_payments WHERE gym_id = ? AND DATE(payment_date) = ? GROUP BY payment_mode
            ) t GROUP BY method",
            [$gymId, $today, $gymId, $today, $gymId, $today, $gymId, $today]
        );

        $outTotal = 0.0;
        $cashOut = 0.0;
        foreach ($outRows as $row) {
            $amt = (float) $row->total;
            $outTotal += $amt;
            if ($row->method === 'cash') {
                $cashOut += $amt;
            }
        }

        return [
            'in' => round(array_sum($methods), 2),
            'out' => round($outTotal, 2),
            'expected_cash' => round($methods['cash'] - $cashOut, 2),
            'by_method' => $methods,
        ];
    }

    private function computeRenewals30d(
        int $gymId,
        ?int $branchId,
        string $cutoff30d,
        string $yesterday,
        string $today
    ): array {
        $ended = MemberMembership::where('gym_id', $gymId)
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->where('status', '!=', 'cancelled')
            ->whereOnDate('end_date', '>=', $cutoff30d)
            ->whereOnDate('end_date', '<=', $yesterday)
            ->get(['id', 'member_id', 'start_date', 'end_date']);

        $endedCount = $ended->count();
        if ($endedCount === 0) {
            return [null, 0];
        }

        $memberIds = $ended->pluck('member_id')->unique()->values()->all();
        $allByMember = MemberMembership::where('gym_id', $gymId)
            ->whereIn('member_id', $memberIds)
            ->where('status', '!=', 'cancelled')
            ->get(['id', 'member_id', 'status', 'start_date', 'end_date'])
            ->groupBy('member_id');

        $renewedMemberships = 0;
        $unrenewedMemberIds = [];

        foreach ($ended as $mm) {
            $memberPlans = $allByMember->get($mm->member_id, collect());
            $windowEnd = $mm->end_date->copy()->addDays(15)->toDateString();
            $mmStartStr = $mm->start_date->toDateString();
            $mmEndStr = $mm->end_date->toDateString();

            $hasRenewal = $memberPlans->contains(function (MemberMembership $other) use ($mm, $mmStartStr, $mmEndStr, $windowEnd) {
                if ($other->id === $mm->id || !$other->start_date || !$other->end_date) {
                    return false;
                }
                $oStart = $other->start_date->toDateString();
                $oEnd = $other->end_date->toDateString();
                return $oStart > $mmStartStr && $oStart <= $windowEnd && $oEnd > $mmEndStr;
            });

            if ($hasRenewal) {
                $renewedMemberships++;
            } else {
                $hasCurrentlyValid = $memberPlans->contains(function (MemberMembership $other) use ($today) {
                    return $other->status === 'active'
                        && $other->start_date
                        && $other->end_date
                        && $other->start_date->toDateString() <= $today
                        && $other->end_date->toDateString() >= $today;
                });
                if (!$hasCurrentlyValid) {
                    $unrenewedMemberIds[$mm->member_id] = true;
                }
            }
        }

        $rate = $endedCount < 5 ? null : round(($renewedMemberships / $endedCount) * 100, 1);

        return [$rate, count($unrenewedMemberIds)];
    }

    private function computeBranches(int $gymId, string $monthStart, string $today): array
    {
        $branches = Branch::where('gym_id', $gymId)
            ->where('is_active', true)
            ->orderByDesc('is_primary')
            ->orderBy('id')
            ->get(['id', 'name']);

        if ($branches->count() <= 1) {
            return [];
        }

        $payByBranch = DB::table('payments')
            ->where('gym_id', $gymId)
            ->where('status', 'completed')
            ->where('type', 'payment')
            ->whereOnDate('payment_date', '>=', $monthStart)
            ->whereOnDate('payment_date', '<=', $today)
            ->selectRaw('branch_id, SUM(amount) as total')
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id');

        $activeByBranch = DB::table('member_memberships')
            ->where('gym_id', $gymId)
            ->where('status', 'active')
            ->whereOnDate('start_date', '<=', $today)
            ->whereOnDate('end_date', '>=', $today)
            ->selectRaw('branch_id, COUNT(DISTINCT member_id) as cnt')
            ->groupBy('branch_id')
            ->pluck('cnt', 'branch_id');

        $invDuesByBranch = DB::table('invoices')
            ->where('gym_id', $gymId)
            ->whereNull('deleted_at')
            ->where('status', '!=', 'cancelled')
            ->where('balance_due', '>', 0)
            ->selectRaw('branch_id, SUM(balance_due) as total')
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id');

        $posDuesByBranch = DB::table('pos_orders')
            ->where('gym_id', $gymId)
            ->whereNotIn('status', ['cancelled', 'refunded'])
            ->where('balance_due', '>', 0)
            ->selectRaw('branch_id, SUM(balance_due) as total')
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id');

        return $branches->map(function (Branch $b) use ($payByBranch, $activeByBranch, $invDuesByBranch, $posDuesByBranch) {
            $udhar = round((float) ($invDuesByBranch[$b->id] ?? 0) + (float) ($posDuesByBranch[$b->id] ?? 0), 2);
            return [
                'id' => $b->id,
                'name' => $b->name,
                'collections_month' => round((float) ($payByBranch[$b->id] ?? 0), 2),
                'active_members' => (int) ($activeByBranch[$b->id] ?? 0),
                'udhar' => $udhar,
            ];
        })->values()->all();
    }
}
