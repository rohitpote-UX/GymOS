import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, UserCheck } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Button, Card, EmptyState, ListRow, SkeletonRow, StatusPill } from '../../components/ui';
import { toast } from '../../components/feedback/feedbackStore';

interface PunchDay {
  id: number;
  date: string;
  in: string | null;
  out: string | null;
  method: string;
}

interface StaffRow {
  user_id: number;
  name: string;
  role: string;
  today: PunchDay | null;
}

/** Small card on the desk for the logged-in staff member: one button, punch in then punch out. */
export function MyPunchCard({ branchId }: { branchId: number | null }) {
  const { t } = useTranslation();
  const [today, setToday] = useState<PunchDay | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ today: PunchDay | null }>('/attendance/staff/me');
      setToday(res.data.today);
    } catch {
      // module may be off for this role; hide quietly
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const punch = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ state: 'in' | 'out'; today: PunchDay }>('/attendance/staff/punch', { branch_id: branchId });
      setToday(res.data.today);
      toast.success(
        res.data.state === 'in'
          ? t('staff_att.punched_in', 'Punched in at {{time}}', { time: res.data.today.in })
          : t('staff_att.punched_out', 'Punched out at {{time}}', { time: res.data.today.out })
      );
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;

  const status = !today
    ? t('staff_att.not_in', 'You have not punched in today')
    : today.out
      ? t('staff_att.done', 'In {{in}} · Out {{out}}', { in: today.in, out: today.out })
      : t('staff_att.in_since', 'In since {{time}}', { time: today.in });

  return (
    <Card padding="sm" className="flex items-center gap-3">
      <Clock className="w-5 h-5 text-ak-ink-2 shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="ak-small font-semibold text-ak-ink">{t('staff_att.my_title', 'My attendance')}</p>
        <p className="ak-tiny text-ak-muted truncate">{status}</p>
      </div>
      <Button size="sm" variant={today && !today.out ? 'secondary' : 'primary'} loading={busy} onClick={punch}>
        {today && !today.out ? t('staff_att.punch_out', 'Punch out') : t('staff_att.punch_in', 'Punch in')}
      </Button>
    </Card>
  );
}

/** Owner/manager tab: who from the team came in today. */
export function StaffToday() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [present, setPresent] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ staff: StaffRow[]; present: number; total: number }>('/attendance/staff/today')
      .then((res) => {
        setRows(res.data.staff || []);
        setPresent(res.data.present ?? 0);
        setTotal(res.data.total ?? 0);
      })
      .catch((err) => toast.error(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Card padding="none">
      <div className="px-4 pt-4 pb-2">
        <h2 className="ak-section text-ak-ink">{t('staff_att.today_title', 'Team today')}</h2>
        {!loading && (
          <p className="ak-small text-ak-muted">{t('staff_att.present_of', '{{present}} of {{total}} came in', { present, total })}</p>
        )}
      </div>
      {loading ? (
        <div className="p-4 space-y-3">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<UserCheck className="w-6 h-6" />} title={t('staff_att.no_staff', 'No staff added yet')} />
      ) : (
        rows.map((r) => (
          <ListRow
            key={r.user_id}
            divided
            title={r.name}
            subtitle={
              r.today
                ? r.today.out
                  ? t('staff_att.done', 'In {{in}} · Out {{out}}', { in: r.today.in, out: r.today.out })
                  : t('staff_att.in_since', 'In since {{time}}', { time: r.today.in })
                : t(`roles.${r.role}`, r.role.replace(/_/g, ' '))
            }
            trailing={
              <StatusPill
                status={r.today ? 'active' : 'expired'}
                label={r.today ? t('staff_att.present', 'Present') : t('staff_att.absent', 'Not in')}
              />
            }
          />
        ))
      )}
    </Card>
  );
}
