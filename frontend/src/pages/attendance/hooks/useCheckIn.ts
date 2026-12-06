import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import api, { errorMessage } from '../../../api/client';
import { submitWithOutbox } from '../../../lib/outbox';

/** The simple block every check-in endpoint returns (backend App\Support\CheckInDesk::result). */
export interface DeskResult {
  state: 'ok' | 'warn' | 'blocked' | 'inside';
  member_id: number;
  first_name: string;
  full_name: string;
  member_code: string;
  photo_url: string | null;
  needs_photo_check: boolean;
  plan_name: string | null;
  end_date: string | null;
  days_left: number;
  last_day: boolean;
  due: number;
  reason: 'expired' | 'frozen' | 'none' | 'not_started' | null;
  message: string | null;
  log_id: number | null;
  check_in_time: string | null;
}

export interface LogRow {
  id: number;
  check_in_at: string;
  check_out_at?: string | null;
  method: string;
  person_type?: string;
  notes?: string | null;
  member?: { id: number; first_name: string; last_name?: string | null; member_code: string } | null;
}

export interface TodayStats {
  total_check_ins: number;
  currently_inside: number;
}

export interface SearchMember {
  id: number;
  member_code: string;
  name: string;
  first_name: string;
  phone: string;
  photo_url: string | null;
  status: string;
  plan_name: string | null;
  days_left: number | null;
  valid_today: boolean;
  due: number;
}

export type CheckInOutcome =
  | { kind: 'result'; result: DeskResult }
  | { kind: 'queued'; name: string }
  | { kind: 'error'; message: string };

function resultFrom(data: unknown): DeskResult | null {
  const r = (data as { result?: DeskResult } | null)?.result;
  return r && typeof r.state === 'string' ? r : null;
}

/** Data + actions for the front-desk check-in screen and the kiosk. */
export function useCheckIn(branchId: number | null, method: 'front_desk' | 'kiosk' = 'front_desk') {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [stats, setStats] = useState<TodayStats>({ total_check_ins: 0, currently_inside: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const [logsRes, statsRes] = await Promise.all([
        api.get<{ data: LogRow[] }>('/attendance', { params: { per_page: 50 } }),
        api.get<TodayStats>('/attendance/today-stats'),
      ]);
      if (!mounted.current) return;
      setLogs(logsRes.data.data || []);
      setStats({
        total_check_ins: statsRes.data.total_check_ins ?? 0,
        currently_inside: statsRes.data.currently_inside ?? 0,
      });
    } catch {
      // offline: keep what we have
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh, branchId]);

  /** Scanned pass (rotating token, old pass, member code or phone). */
  const scan = useCallback(
    async (payload: string, override?: { reason_note: string }): Promise<CheckInOutcome> => {
      setBusy(true);
      try {
        const res = await api.post('/attendance/scan-member-pass', {
          pass_payload: payload,
          branch_id: branchId,
          ...(override ? { override: true, reason_note: override.reason_note } : {}),
        });
        refresh();
        const result = resultFrom(res.data);
        return result ? { kind: 'result', result } : { kind: 'error', message: res.data?.message || '' };
      } catch (err) {
        if (axios.isAxiosError(err)) {
          const result = resultFrom(err.response?.data);
          if (result) return { kind: 'result', result };
        }
        return { kind: 'error', message: errorMessage(err) };
      } finally {
        setBusy(false);
      }
    },
    [branchId, refresh]
  );

  /** Tap on a searched member (works offline through the outbox). */
  const checkInMember = useCallback(
    async (member: { id: number; first_name: string; member_code: string }, override?: { reason_note: string }): Promise<CheckInOutcome> => {
      setBusy(true);
      try {
        const res = await submitWithOutbox(
          '/attendance/check-in',
          {
            member_id: member.id,
            branch_id: branchId,
            method,
            ...(override ? { override: true, reason_note: override.reason_note } : {}),
          },
          `Check-in: ${member.first_name} (${member.member_code})`
        );
        if (res.queued) return { kind: 'queued', name: member.first_name };
        refresh();
        const result = resultFrom(res.data);
        return result ? { kind: 'result', result } : { kind: 'error', message: '' };
      } catch (err) {
        if (axios.isAxiosError(err)) {
          const result = resultFrom(err.response?.data);
          if (result) return { kind: 'result', result };
        }
        return { kind: 'error', message: errorMessage(err) };
      } finally {
        setBusy(false);
      }
    },
    [branchId, method, refresh]
  );

  const checkOut = useCallback(
    async (logId: number): Promise<string | null> => {
      try {
        await api.post(`/attendance/${logId}/check-out`);
        refresh();
        return null;
      } catch (err) {
        return errorMessage(err);
      }
    },
    [refresh]
  );

  return { logs, stats, loading, busy, refresh, scan, checkInMember, checkOut };
}
