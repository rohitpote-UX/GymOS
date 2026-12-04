import { useCallback, useEffect, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import api from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/formatters';

export interface TodayWorkItem {
  id: number;
  type: 'dues_overdue' | 'overdue_payment' | 'expiring_membership' | 'expired_membership' | 'absent_member' | 'birthday_today' | 'lead_followup' | 'uncontacted_lead' | 'low_stock' | 'expiring_product' | string;
  severity: 'critical' | 'warning' | 'info' | string;
  title: string;
  subject_kind?: 'member' | 'lead' | 'stock' | 'other';
  member_id: number | null;
  member_code?: string | null;
  member_name: string;
  phone: string | null;
  amount: number | null;
  date: string | null;
  action: 'take_fee' | 'renew' | 'call' | 'remind' | 'open';
}

export interface TodayMoneyMethods {
  cash: number;
  upi: number;
  card: number;
  bank_transfer: number;
  online: number;
  other: number;
}

export function formatMethodSplit(
  byMethod: Partial<TodayMoneyMethods> | undefined,
  lang: string,
  t: TFunction,
): string {
  if (!byMethod) return '';
  const ordered: Array<{ key: keyof TodayMoneyMethods; labelKey: string }> = [
    { key: 'cash', labelKey: 'today.cash' },
    { key: 'upi', labelKey: 'today.upi' },
    { key: 'card', labelKey: 'today.card' },
    { key: 'bank_transfer', labelKey: 'today.bank_transfer' },
    { key: 'online', labelKey: 'today.online' },
    { key: 'other', labelKey: 'today.other' },
  ];
  return ordered
    .filter(({ key }) => Number(byMethod[key] ?? 0) > 0)
    .map(({ key, labelKey }) => `${t(labelKey)} ${money(Number(byMethod[key]), lang)}`)
    .join(' · ');
}

export interface TodayData {
  date: string;
  money: {
    visible: boolean;
    in_total: number;
    by_method: TodayMoneyMethods;
    out_total: number;
    expected_cash: number;
  };
  inside_now: number;
  checkins_today: number;
  work: TodayWorkItem[];
  work_total: number;
  new_gym: boolean;
  setup: { plans: number; members: number; qr: number };
}

export function useToday(limit = 5) {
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
        params: {
          limit,
          ...(activeBranchId ? { branch_id: activeBranchId } : {}),
        },
      });
      if (mountedRef.current) setData(res.data);
    } catch {
      if (mountedRef.current) setError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [activeBranchId, limit]);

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
