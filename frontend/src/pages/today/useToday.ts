import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { useAuth } from '../../context/AuthContext';

export interface TodayWorkItem {
  id: number;
  type: 'dues_overdue' | 'expiring_membership' | 'expired_membership' | 'absent_member' | 'birthday_today' | 'lead_followup' | string;
  severity: 'critical' | 'warning' | 'info' | string;
  title: string;
  member_id: number | null;
  member_code?: string | null;
  member_name: string;
  phone: string | null;
  amount: number | null;
  date: string | null;
  action: 'take_fee' | 'renew' | 'call' | 'remind' | 'open';
}

export interface TodayData {
  date: string;
  money: {
    visible: boolean;
    in_total: number;
    by_method: { cash: number; upi: number; card: number; online: number };
    out_total: number;
  };
  inside_now: number;
  checkins_today: number;
  work: TodayWorkItem[];
  work_total: number;
  new_gym: boolean;
  setup: { plans: number; members: number; qr: number };
}

export function useToday() {
  const { t } = useTranslation();
  const { activeBranchId } = useAuth();
  const [data, setData] = useState<TodayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const mountedRef = useRef(true);
  const pendingTimers = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchToday = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const res = await api.get<TodayData>('/today', {
        params: activeBranchId ? { branch_id: activeBranchId } : undefined,
      });
      if (mountedRef.current) setData(res.data);
    } catch {
      if (mountedRef.current) setError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    setData(null);
    void fetchToday();
  }, [fetchToday]);

  const markDone = useCallback((item: TodayWorkItem) => {
    const existingTimer = pendingTimers.current.get(item.id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        work: prev.work.filter((w) => w.id !== item.id),
        work_total: Math.max(0, prev.work_total - 1),
      };
    });

    const timer = window.setTimeout(async () => {
      pendingTimers.current.delete(item.id);
      try {
        await api.post(`/action-center/${item.id}/resolve`, {
          resolution_notes: 'Done from Today',
          status: 'resolved',
        });
      } catch {
        toast.error(t('common.error', 'Something went wrong'));
        if (mountedRef.current) void fetchToday();
      }
    }, 6000);

    pendingTimers.current.set(item.id, timer);

    toast.undo(`${item.member_name} · ${t('today.marked_done')}`, () => {
      const activeTimer = pendingTimers.current.get(item.id);
      if (activeTimer !== undefined) {
        window.clearTimeout(activeTimer);
        pendingTimers.current.delete(item.id);
      }
      if (mountedRef.current) {
        setData((prev) => {
          if (!prev) return prev;
          if (prev.work.some((w) => w.id === item.id)) return prev;
          return {
            ...prev,
            work: [item, ...prev.work].slice(0, 5),
            work_total: prev.work_total + 1,
          };
        });
      }
    });
  }, [fetchToday, t]);

  return { data, loading, error, retry: fetchToday, markDone };
}
