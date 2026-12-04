import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../api/client';
import type { TodayMoneyMethods } from './useToday';
import type { TrendPoint } from './MiniBarChart';

export interface BusinessSnapshotData {
  as_of: string;
  today: {
    in: number;
    out: number;
    expected_cash: number;
    vs_same_day_last_week_pct: number | null;
    by_method: TodayMoneyMethods;
  };
  month: {
    collections: number;
    collections_last_month_same_days: number;
    collections_last_month_total: number;
    expenses: number;
    store_sales: number;
    store_cost: number;
    store_profit: number;
    profit: number;
    udhar: {
      membership: number;
      store: number;
      total: number;
      overdue: number;
    };
  };
  members: {
    active: number;
    new_this_month: number;
    ending_7_days: number;
    expired_30_days_not_renewed: number;
    renewal_rate_30d: number | null;
    visits_today: number;
    avg_daily_visits_30d: number;
  };
  growth: {
    enquiries_month: number;
    trials_month: number;
    converted_month: number;
    conversion_pct: number;
  };
  store: {
    enabled: boolean;
    sales_today?: number;
    low_stock?: number;
    expiring_30d?: number;
  };
  trend_30d: TrendPoint[];
  branches: Array<{
    id: number;
    name: string;
    collections_month: number;
    active_members: number;
    udhar: number;
  }>;
  headline: {
    tone: 'good' | 'watch' | 'alert';
    key: string;
    params: {
      amount: number;
      calls: number;
      udhar: number;
    };
  };
}

export function useBusinessSnapshot(branchParam: number | 'all' | null, enabled = true) {
  const [data, setData] = useState<BusinessSnapshotData | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchSnapshot = useCallback(async () => {
    if (!enabled) return;
    try {
      setLoading(true);
      setError(false);
      const res = await api.get<BusinessSnapshotData>('/today/business', {
        params: branchParam ? { branch_id: branchParam } : undefined,
      });
      if (mountedRef.current) setData(res.data);
    } catch {
      if (mountedRef.current) setError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [branchParam, enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setData(null);
    void fetchSnapshot();
  }, [fetchSnapshot, enabled]);

  return { data, loading, error, refresh: fetchSnapshot };
}
