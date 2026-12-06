import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../../api/client';
import { openCheckout } from '../../../lib/razorpay';
import type {
  AttendanceStats,
  BootstrapPayload,
  MemberInvoice,
  MembershipPlanOption,
  PaymentRecord,
  ProgressLogItem,
} from '../types';

interface CachedBundle {
  savedAt: string;
  bootstrap: BootstrapPayload;
}

const bootCacheKey = (userId: number) => `gym_member_boot_v1_${userId}`;

function readBootCache(userId?: number): CachedBundle | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(bootCacheKey(userId));
    return raw ? (JSON.parse(raw) as CachedBundle) : null;
  } catch {
    return null;
  }
}

function writeBootCache(userId: number, bootstrap: BootstrapPayload): string {
  const savedAt = new Date().toISOString();
  try {
    localStorage.setItem(bootCacheKey(userId), JSON.stringify({ savedAt, bootstrap }));
  } catch {
    // ignore storage quota errors
  }
  return savedAt;
}

export function usePortalData(userId?: number) {
  const { t } = useTranslation();
  const initialCache = readBootCache(userId);

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(
    initialCache?.bootstrap ?? null
  );
  const [lastCachedAt, setLastCachedAt] = useState<string | null>(initialCache?.savedAt ?? null);
  const [isCachedFallback, setIsCachedFallback] = useState(false);

  const [loading, setLoading] = useState(!initialCache?.bootstrap);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Lazy-loaded tab data
  const [attendance, setAttendance] = useState<AttendanceStats | null>(null);
  const [progressLogs, setProgressLogs] = useState<ProgressLogItem[] | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[] | null>(null);
  const [invoices, setInvoices] = useState<MemberInvoice[] | null>(null);
  const [onlinePayAvailable, setOnlinePayAvailable] = useState(false);
  const [fakePayMode, setFakePayMode] = useState(false);
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);
  const [plans, setPlans] = useState<MembershipPlanOption[]>([]);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get<BootstrapPayload>('/member-portal/bootstrap');
      setBootstrap(data);
      setIsCachedFallback(false);
      if (userId) {
        setLastCachedAt(writeBootCache(userId, data));
      }
    } catch (err) {
      const cached = readBootCache(userId);
      if (cached?.bootstrap) {
        setBootstrap(cached.bootstrap);
        setLastCachedAt(cached.savedAt);
        setIsCachedFallback(true);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const loadAttendance = useCallback(async () => {
    try {
      const { data } = await api.get<AttendanceStats>('/member-portal/attendance');
      setAttendance(data);
    } catch {
      // keep existing state when offline
    }
  }, []);

  const loadProgress = useCallback(async () => {
    try {
      const { data } = await api.get<{ progress_logs: ProgressLogItem[] }>(
        '/member-portal/my-progress'
      );
      setProgressLogs(data.progress_logs || []);
    } catch {
      // keep existing state when offline
    }
  }, []);

  const loadPayments = useCallback(async () => {
    try {
      const { data } = await api.get<{
        payments?: PaymentRecord[];
        membership_payments?: PaymentRecord[];
        invoices?: MemberInvoice[];
        online_pay_available?: boolean;
        fake?: boolean;
      }>('/member-portal/payments');
      setPayments(data.membership_payments || data.payments || []);
      setInvoices(data.invoices || []);
      setOnlinePayAvailable(Boolean(data.online_pay_available));
      setFakePayMode(Boolean(data.fake));
    } catch {
      // keep existing state when offline
    }
  }, []);

  const loadPlans = useCallback(async () => {
    if (plans.length > 0) return;
    try {
      const { data } = await api.get('/membership-plans');
      setPlans(data.plans || data.data || []);
    } catch {
      // ignore
    }
  }, [plans.length]);

  const acceptConsent = async () => {
    const { data } = await api.post<{ app_consent_at: string }>('/member-portal/consent');
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            profile: { ...prev.profile, app_consent_at: data.app_consent_at },
          }
        : prev
    );
  };

  const incrementWater = async (amountMl: number, action: 'add' | 'subtract' = 'add') => {
    try {
      const { data } = await api.post('/member-portal/water-log', {
        amount_ml: amountMl,
        action,
      });
      if (data?.water) {
        setBootstrap((prev) =>
          prev ? { ...prev, today: { ...prev.today, water: data.water } } : prev
        );
        flashNotice(
          action === 'add'
            ? `+${amountMl} ml logged`
            : `-${amountMl} ml adjusted`
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const toggleMeal = async (slotKey: string, currentStatus: boolean) => {
    const diet = bootstrap?.today.today_diet;
    if (!diet) return;
    try {
      await api.post('/member-portal/meal-log/toggle', {
        diet_plan_id: diet.plan_id,
        meal_slot: slotKey,
        is_completed: !currentStatus,
      });
      setBootstrap((prev) => {
        if (!prev?.today.today_diet) return prev;
        const meals = prev.today.today_diet.meals.map((m) =>
          m.slot === slotKey ? { ...m, is_completed: !currentStatus } : m
        );
        const done = meals.filter((m) => m.is_completed).length;
        return {
          ...prev,
          today: {
            ...prev.today,
            today_diet: {
              ...prev.today.today_diet,
              meals,
              completed_meals_count: done,
              completion_percent: Math.round((done / Math.max(1, meals.length)) * 100),
            },
          },
        };
      });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const logSet = async (payload: {
    workout_plan_id: number;
    day_name: string;
    exercise_name: string;
    set_number: number;
    reps: number;
    weight_kg: number;
  }) => {
    await api.post('/member-portal/workout-session/log-set', payload);
    await fetchBootstrap();
  };

  const completeWorkout = async (payload: {
    workout_plan_id: number;
    day_name: string;
    duration_minutes: number;
    rating: number;
    notes: string;
  }) => {
    await api.post('/member-portal/workout-session/complete', payload);
    flashNotice(t('fitness_dashboard.workout_completed', 'Completed Today'));
    await fetchBootstrap();
  };

  const saveProgress = async (payload: Record<string, number | string | null>) => {
    await api.post('/member-portal/record-progress', payload);
    flashNotice(t('common.saved', 'Saved'));
    await Promise.all([fetchBootstrap(), loadProgress()]);
  };

  const updateWeeklyGoal = async (days: number) => {
    try {
      await api.post('/member-portal/goals', {
        title: 'Weekly Gym Visits',
        category: 'weekly_visits',
        target_value: days,
        unit: 'days',
      });
      setBootstrap((prev) => (prev ? { ...prev, week_target: days } : prev));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const submitRenewal = async (planId: number | null, notes: string) => {
    await api.post('/member-portal/renew-request', { plan_id: planId, notes });
    flashNotice(t('member_app.request_sent', 'Request sent to your gym team.'));
  };

  const payInvoiceOnline = async (invoice: MemberInvoice) => {
    try {
      setPayingInvoiceId(invoice.id);
      setError(null);
      const { data: orderData } = await api.post(
        `/member-portal/invoices/${invoice.id}/create-order`
      );
      const paymentResponse = await openCheckout({
        key: orderData.razorpay_key_id,
        amount_paise: orderData.amount_paise,
        order_id: orderData.order_id,
        name: bootstrap?.profile.gym_name || 'Gym',
        description: invoice.invoice_number,
        prefill: { name: bootstrap?.profile.name || '', contact: '', email: '' },
        fake: Boolean(orderData.fake ?? fakePayMode),
        confirmText: t(
          'member_portal.confirm_test_payment',
          'Test payment: Confirm simulated dues payment?'
        ),
      });
      if (!paymentResponse) return;
      const { data: verifyRes } = await api.post(
        `/member-portal/invoices/${invoice.id}/verify-payment`,
        {
          razorpay_payment_id: paymentResponse.razorpay_payment_id,
          razorpay_order_id: paymentResponse.razorpay_order_id,
          razorpay_signature: paymentResponse.razorpay_signature,
        }
      );
      const paidAmount = Number(
        verifyRes?.payment?.amount ?? orderData.amount ?? invoice.balance_due
      );
      flashNotice(
        t('member_portal.payment_received', 'Payment of ₹{{amount}} received successfully!', {
          amount: paidAmount.toLocaleString('en-IN'),
        })
      );
      await Promise.all([fetchBootstrap(), loadPayments()]);
    } catch (err: unknown) {
      const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
      if (code === 'online_pay_off') {
        setOnlinePayAvailable(false);
        setError(
          t(
            'member_portal.online_pay_unavailable_dues',
            'Online payment is not enabled right now. Please pay at the gym reception counter.'
          )
        );
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setPayingInvoiceId(null);
    }
  };

  return {
    bootstrap,
    lastCachedAt,
    isCachedFallback,
    loading,
    error,
    setError,
    notice,
    setNotice,
    attendance,
    progressLogs,
    payments,
    invoices,
    onlinePayAvailable,
    payingInvoiceId,
    plans,
    fetchBootstrap,
    loadAttendance,
    loadProgress,
    loadPayments,
    loadPlans,
    acceptConsent,
    incrementWater,
    toggleMeal,
    logSet,
    completeWorkout,
    saveProgress,
    updateWeeklyGoal,
    submitRenewal,
    payInvoiceOnline,
  };
}
