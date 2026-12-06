import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MonitorSmartphone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, PageHeader, SkeletonCard, Tabs } from '../../components/ui';
import CheckInDesk from './CheckInDesk';
import { MyPunchCard, StaffToday } from './StaffAttendance';

const QrPosters = lazy(() => import('./QrPosters'));

type Tab = 'desk' | 'posters' | 'staff';

/** Attendance: Desk (check members in) · QR posters · Team today (owner/manager). */
export default function AttendancePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, activeBranchId } = useAuth();
  const perms = user?.permissions || [];
  const can = (p: string) => perms.includes('*') || perms.includes(p);
  const [tab, setTab] = useState<Tab>('desk');

  const items: { value: Tab; label: string }[] = [
    { value: 'desk', label: t('attendance.tab_desk', 'Desk') },
    { value: 'posters', label: t('attendance.tab_posters', 'QR posters') },
  ];
  if (can('staff.view')) items.push({ value: 'staff', label: t('attendance.tab_staff', 'Team today') });

  return (
    <div className="w-full min-w-0 p-3 sm:p-6 max-w-3xl mx-auto space-y-4">
      <PageHeader
        title={t('attendance.page_title', 'Attendance')}
        subtitle={t('attendance.page_sub', 'Check members in by name, mobile or pass')}
        action={
          can('attendance.record') ? (
            <Button variant="secondary" size="sm" icon={<MonitorSmartphone className="w-4 h-4" />} onClick={() => navigate('/attendance/kiosk')}>
              {t('attendance.open_kiosk', 'Kiosk')}
            </Button>
          ) : undefined
        }
      />

      <Tabs items={items} value={tab} onChange={setTab} fullWidth ariaLabel={t('attendance.page_title', 'Attendance')} />

      {tab === 'desk' && (
        <>
          {user?.role !== 'member' && <MyPunchCard branchId={activeBranchId} />}
          <CheckInDesk branchId={activeBranchId} />
        </>
      )}
      {tab === 'posters' && (
        <Suspense fallback={<SkeletonCard />}>
          <QrPosters />
        </Suspense>
      )}
      {tab === 'staff' && <StaffToday />}
    </div>
  );
}
