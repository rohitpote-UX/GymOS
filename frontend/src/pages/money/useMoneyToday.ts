import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';

export interface MoneyEntry {
  id: string;
  kind: 'payment' | 'refund' | 'expense' | 'pos' | 'visitor_pass';
  record_id: number;
  title: string;
  subtitle: string;
  method: string;
  amount: number;
  is_minus: boolean;
  time?: string | null;
  can_void?: boolean;
  collected_by_user_id?: number | null;
  member_id?: number | null;
  receipt_number?: string | null;
}

export interface MoneyTodayData {
  date: string;
  branch_id: number;
  in: number;
  out: number;
  in_drawer: number;
  by_method: {
    cash: number;
    upi: number;
    card: number;
    bank: number;
  };
  udhar: {
    amount: number;
    people_count: number;
  };
  is_closed_today: boolean;
  draft_expenses_count: number;
  entries: MoneyEntry[];
}

export function useMoneyToday(branchId?: number | null) {
  const [data, setData] = useState<MoneyTodayData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const params = branchId ? { branch_id: branchId } : undefined;
      const res = await api.get<MoneyTodayData>('/money/today', { params });
      setData(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, refresh: load };
}
