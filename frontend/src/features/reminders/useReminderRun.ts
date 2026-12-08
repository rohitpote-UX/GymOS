import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import type { ReminderRunItem } from './messages';

/** People sent per request; the next page is fetched when this many or fewer are left. */
const PAGE_SIZE = 20;
const REFILL_AT = 3;

interface RunResponse {
  total: number;
  done_today: number;
  remaining?: number;
  items: ReminderRunItem[];
  api_enabled: boolean;
}

interface RunProgressStorage {
  date: string;
  sentCount: number;
  skippedCount: number;
  pendingSendId: number | null;
  pendingMemberId: number | null;
}

const todayIso = () => new Date().toISOString().slice(0, 10);
const storageKey = (gymId?: number | null) =>
  `gym_reminder_run_v1_${gymId ?? 'default'}_${todayIso()}`;

function loadRunProgress(gymId?: number | null): RunProgressStorage {
  const fallback: RunProgressStorage = {
    date: todayIso(),
    sentCount: 0,
    skippedCount: 0,
    pendingSendId: null,
    pendingMemberId: null,
  };
  try {
    const raw = localStorage.getItem(storageKey(gymId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as RunProgressStorage;
    return parsed.date === todayIso() ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveRunProgress(gymId: number | null | undefined, state: RunProgressStorage): void {
  try {
    localStorage.setItem(storageKey(gymId), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function useReminderRun(gymId?: number | null, focusMemberId?: number | null) {
  const initial = loadRunProgress(gymId);

  const [items, setItems] = useState<ReminderRunItem[]>([]);
  const [remaining, setRemaining] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const refilling = useRef(false);
  const [total, setTotal] = useState(0);
  const [doneToday, setDoneToday] = useState(0);
  const [apiEnabled, setApiEnabled] = useState(false);
  const [attributedRevenue7d, setAttributedRevenue7d] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [submittingResult, setSubmittingResult] = useState(false);

  const [sentCount, setSentCount] = useState(initial.sentCount);
  const [skippedCount, setSkippedCount] = useState(initial.skippedCount);
  const [pendingSendId, setPendingSendId] = useState<number | null>(initial.pendingSendId);
  const [pendingMemberId, setPendingMemberId] = useState<number | null>(initial.pendingMemberId);
  const [showConfirmSheet, setShowConfirmSheet] = useState(Boolean(initial.pendingSendId));

  const persist = useCallback(
    (next: Partial<RunProgressStorage>) => {
      const merged: RunProgressStorage = {
        date: todayIso(),
        sentCount: next.sentCount ?? sentCount,
        skippedCount: next.skippedCount ?? skippedCount,
        pendingSendId: next.pendingSendId !== undefined ? next.pendingSendId : pendingSendId,
        pendingMemberId: next.pendingMemberId !== undefined ? next.pendingMemberId : pendingMemberId,
      };
      saveRunProgress(gymId, merged);
    },
    [gymId, sentCount, skippedCount, pendingSendId, pendingMemberId]
  );

  const fetchRun = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setExhausted(false);
      const focus = pendingMemberId ?? focusMemberId ?? undefined;
      const [runRes, statsRes] = await Promise.all([
        api.get<RunResponse>('/reminders/run', { params: { limit: PAGE_SIZE, focus_member_id: focus } }),
        api.get<{ attributed_revenue_7d: number }>('/reminders/stats').catch(() => ({ data: { attributed_revenue_7d: 0 } })),
      ]);

      const nextItems = runRes.data.items || [];
      setItems(nextItems);
      setRemaining(runRes.data.remaining ?? nextItems.length);
      setTotal(runRes.data.total || 0);
      setDoneToday(runRes.data.done_today || 0);
      setApiEnabled(Boolean(runRes.data.api_enabled));
      setAttributedRevenue7d(Number(statsRes.data.attributed_revenue_7d || 0));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
    // pendingMemberId is read once at load to keep an opened-but-unconfirmed person in view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusMemberId]);

  useEffect(() => {
    fetchRun();
  }, [fetchRun]);

  // The server sends people a page at a time. People already handled drop out of the run on
  // the server, so asking again returns the next ones; fetch quietly before the list runs dry.
  useEffect(() => {
    if (loading || refilling.current || exhausted || items.length > REFILL_AT || remaining <= items.length) return;
    refilling.current = true;
    api
      .get<RunResponse>('/reminders/run', { params: { limit: PAGE_SIZE } })
      .then(({ data }) => {
        const fresh = data.items || [];
        setItems((prev) => {
          const have = new Set(prev.map((i) => i.member_id));
          const more = fresh.filter((i) => !have.has(i.member_id));
          if (more.length === 0) setExhausted(true);
          return more.length ? [...prev, ...more] : prev;
        });
        // The person opened but not yet confirmed is no longer "due" on the server.
        setRemaining((data.remaining ?? fresh.length) + (pendingMemberId !== null ? 1 : 0));
      })
      .catch(() => setExhausted(true))
      .finally(() => {
        refilling.current = false;
      });
  }, [loading, exhausted, items.length, remaining, pendingMemberId]);

  // Trigger confirmation sheet cleanly when user switches back from WhatsApp
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && pendingSendId) {
        setShowConfirmSheet(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [pendingSendId]);

  const currentItem =
    (pendingMemberId ? items.find((i) => i.member_id === pendingMemberId) : null) ??
    items[0] ??
    null;

  const openCurrentWhatsApp = async (customMessage: string) => {
    if (!currentItem) return;
    setOpening(true);
    setError(null);
    try {
      const { data } = await api.post<{ id: number; wa_url: string }>('/reminders/open', {
        member_id: currentItem.member_id,
        rule_key: currentItem.rule_key,
        language: currentItem.language,
        amount_due: currentItem.amount_due ?? undefined,
        message: customMessage.trim() || currentItem.message,
      });

      setPendingSendId(data.id);
      setPendingMemberId(currentItem.member_id);
      setShowConfirmSheet(true);
      persist({ pendingSendId: data.id, pendingMemberId: currentItem.member_id });

      window.open(data.wa_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setOpening(false);
    }
  };

  const submitResult = async (result: 'confirmed' | 'skipped' | 'wrong_number' | 'later') => {
    if (!pendingSendId) {
      setShowConfirmSheet(false);
      return;
    }
    setSubmittingResult(true);
    setError(null);
    try {
      await api.post(`/reminders/${pendingSendId}/result`, { result });

      const nextSent = result === 'confirmed' ? sentCount + 1 : sentCount;
      const nextSkipped = result !== 'confirmed' ? skippedCount + 1 : skippedCount;

      setSentCount(nextSent);
      setSkippedCount(nextSkipped);
      setDoneToday((d) => d + 1);
      setItems((prev) =>
        pendingMemberId ? prev.filter((i) => i.member_id !== pendingMemberId) : prev.slice(1)
      );
      setRemaining((r) => Math.max(0, r - 1));
      setPendingSendId(null);
      setPendingMemberId(null);
      setShowConfirmSheet(false);
      persist({
        sentCount: nextSent,
        skippedCount: nextSkipped,
        pendingSendId: null,
        pendingMemberId: null,
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmittingResult(false);
    }
  };

  const skipWithoutOpening = async () => {
    if (!currentItem) return;
    setOpening(true);
    setError(null);
    try {
      const { data } = await api.post<{ id: number }>('/reminders/open', {
        member_id: currentItem.member_id,
        rule_key: currentItem.rule_key,
        message: currentItem.message,
      });
      await api.post(`/reminders/${data.id}/result`, { result: 'skipped' });
      const nextSkipped = skippedCount + 1;
      setSkippedCount(nextSkipped);
      setDoneToday((d) => d + 1);
      setItems((prev) => prev.filter((i) => i.member_id !== currentItem.member_id));
      setRemaining((r) => Math.max(0, r - 1));
      persist({ skippedCount: nextSkipped });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setOpening(false);
    }
  };

  return {
    items,
    /** Everyone still due today, not just the page loaded. */
    peopleLeft: Math.max(remaining, items.length),
    currentItem,
    total,
    doneToday,
    apiEnabled,
    attributedRevenue7d,
    loading,
    error,
    opening,
    submittingResult,
    sentCount,
    skippedCount,
    showConfirmSheet,
    setShowConfirmSheet,
    openCurrentWhatsApp,
    submitResult,
    skipWithoutOpening,
    refresh: fetchRun,
  };
}
