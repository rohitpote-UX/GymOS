<?php

namespace App\Services;

use App\Models\Expense;
use App\Models\Payment;
use App\Models\PosOrder;
use App\Models\PosRefund;
use App\Models\SupplierPayment;
use App\Models\User;
use App\Models\VisitorPass;
use App\Support\CurrentGym;

class CashSummaryService
{
    public const METHODS = ['cash', 'upi', 'card', 'bank_transfer', 'online', 'other'];

    /**
     * Compute full cash & digital IN/OUT breakdown for a branch and date,
     * plus cash-only collector totals.
     */
    public function forDay(int $branchId, string $date): array
    {
        $gymId = CurrentGym::require();

        // IN sources
        $paymentsIn = $this->emptyMethods();
        $cashByCollector = [];

        $paymentRows = Payment::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('payment_date', $date)
            ->where('status', 'completed')
            ->where('type', 'payment')
            ->selectRaw('payment_method, collected_by_user_id, SUM(amount) as total')
            ->groupBy('payment_method', 'collected_by_user_id')
            ->get();

        foreach ($paymentRows as $row) {
            $method = $this->normalizeMethod($row->payment_method);
            $amt = (float) $row->total;
            $paymentsIn[$method] = round($paymentsIn[$method] + $amt, 2);
            if ($method === 'cash' && $amt > 0.005) {
                $uid = (int) ($row->collected_by_user_id ?? 0);
                $cashByCollector[$uid] = round(($cashByCollector[$uid] ?? 0.0) + $amt, 2);
            }
        }

        $posIn = $this->emptyMethods();
        $posRows = PosOrder::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->whereOnDate('order_date', $date)
            ->where('status', '!=', 'cancelled')
            ->where('paid_amount', '>', 0)
            ->selectRaw('payment_method, billed_by_user_id, SUM(paid_amount) as total')
            ->groupBy('payment_method', 'billed_by_user_id')
            ->get();

        foreach ($posRows as $row) {
            $method = $this->normalizeMethod($row->payment_method);
            $amt = (float) $row->total;
            $posIn[$method] = round($posIn[$method] + $amt, 2);
            if ($method === 'cash' && $amt > 0.005) {
                $uid = (int) ($row->billed_by_user_id ?? 0);
                $cashByCollector[$uid] = round(($cashByCollector[$uid] ?? 0.0) + $amt, 2);
            }
        }

        $visitorIn = $this->emptyMethods();
        $visitorRows = VisitorPass::where('gym_id', $gymId)
            ->where('branch_id', $branchId)
            ->where('payment_status', 'paid')
            ->where(function ($q) use ($date) {
                $q->whereOnDate('check_in_at', $date)
                    ->orWhere(function ($q2) use ($date) {
                        $q2->whereNull('check_in_at')->whereOnDate('valid_on', $date);
                    });
            })
            ->selectRaw('payment_method, created_by_user_id, SUM(total_amount) as total')
            ->groupBy('payment_method', 'created_by_user_id')
            ->get();

        foreach ($visitorRows as $row) {
            $method = $this->normalizeMethod($row->payment_method);
            $amt = (float) $row->total;
            $visitorIn[$method] = round($visitorIn[$method] + $amt, 2);
            if ($method === 'cash' && $amt > 0.005) {
                $uid = (int) ($row->created_by_user_id ?? 0);
                $cashByCollector[$uid] = round(($cashByCollector[$uid] ?? 0.0) + $amt, 2);
            }
        }

        // OUT sources
        $paymentRefundsOut = $this->aggregateByMethod(
            Payment::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereOnDate('payment_date', $date)
                ->where('status', 'completed')
                ->where('type', 'refund')
                ->selectRaw('payment_method as method, SUM(amount) as total')
                ->groupBy('payment_method')
                ->get()
        );

        $posRefundsOut = $this->aggregateByMethod(
            PosRefund::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereOnDate('refund_date', $date)
                ->selectRaw('payment_mode as method, SUM(amount) as total')
                ->groupBy('payment_mode')
                ->get()
        );

        $expensesOut = $this->aggregateByMethod(
            Expense::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->where('is_draft', false)
                ->whereOnDate('expense_date', $date)
                ->selectRaw('payment_mode as method, SUM(amount) as total')
                ->groupBy('payment_mode')
                ->get()
        );

        $supplierPaymentsOut = $this->aggregateByMethod(
            SupplierPayment::where('gym_id', $gymId)
                ->where('branch_id', $branchId)
                ->whereOnDate('payment_date', $date)
                ->selectRaw('payment_mode as method, SUM(amount) as total')
                ->groupBy('payment_mode')
                ->get()
        );

        $inByMethod = $this->sumMethodMaps([$paymentsIn, $posIn, $visitorIn]);
        $outByMethod = $this->sumMethodMaps([$paymentRefundsOut, $posRefundsOut, $expensesOut, $supplierPaymentsOut]);

        $netByMethod = [];
        foreach (self::METHODS as $method) {
            $netByMethod[$method] = round($inByMethod[$method] - $outByMethod[$method], 2);
        }

        $inTotal = round(array_sum($inByMethod), 2);
        $outTotal = round(array_sum($outByMethod), 2);
        $netTotal = round($inTotal - $outTotal, 2);

        $collectorList = $this->hydrateCollectors($cashByCollector);

        return [
            'branch_id' => $branchId,
            'date' => $date,
            'in' => [
                'total' => $inTotal,
                'by_method' => $inByMethod,
                'by_source' => [
                    'payments' => $this->withTotal($paymentsIn),
                    'pos_orders' => $this->withTotal($posIn),
                    'visitor_passes' => $this->withTotal($visitorIn),
                ],
            ],
            'out' => [
                'total' => $outTotal,
                'by_method' => $outByMethod,
                'by_source' => [
                    'payment_refunds' => $this->withTotal($paymentRefundsOut),
                    'pos_refunds' => $this->withTotal($posRefundsOut),
                    'expenses' => $this->withTotal($expensesOut),
                    'supplier_payments' => $this->withTotal($supplierPaymentsOut),
                ],
            ],
            'net' => [
                'total' => $netTotal,
                'by_method' => $netByMethod,
            ],
            'by_collector' => $collectorList,
        ];
    }

    private function emptyMethods(): array
    {
        return array_fill_keys(self::METHODS, 0.0);
    }

    private function normalizeMethod(?string $raw): string
    {
        $key = strtolower(trim((string) $raw));
        if ($key === 'razorpay') {
            return 'online';
        }
        return in_array($key, self::METHODS, true) ? $key : 'other';
    }

    private function aggregateByMethod(iterable $rows): array
    {
        $map = $this->emptyMethods();
        foreach ($rows as $row) {
            $method = $this->normalizeMethod($row->method ?? null);
            $map[$method] = round($map[$method] + (float) $row->total, 2);
        }
        return $map;
    }

    private function sumMethodMaps(array $maps): array
    {
        $sum = $this->emptyMethods();
        foreach ($maps as $map) {
            foreach (self::METHODS as $method) {
                $sum[$method] = round($sum[$method] + ($map[$method] ?? 0.0), 2);
            }
        }
        return $sum;
    }

    private function withTotal(array $methods): array
    {
        return array_merge($methods, ['total' => round(array_sum($methods), 2)]);
    }

    private function hydrateCollectors(array $cashByCollector): array
    {
        if (empty($cashByCollector)) {
            return [];
        }

        $userIds = array_values(array_filter(array_keys($cashByCollector), fn($id) => $id > 0));
        $names = !empty($userIds)
            ? User::withoutGlobalScopes()->whereIn('id', $userIds)->pluck('name', 'id')->toArray()
            : [];

        $list = [];
        foreach ($cashByCollector as $uid => $amt) {
            if ($amt <= 0.005) {
                continue;
            }
            $list[] = [
                'user_id' => $uid > 0 ? $uid : null,
                'name' => $uid > 0 ? ($names[$uid] ?? 'Staff #' . $uid) : 'Online / Unassigned',
                'amount' => round($amt, 2),
            ];
        }

        usort($list, fn($a, $b) => $b['amount'] <=> $a['amount']);

        return $list;
    }
}
