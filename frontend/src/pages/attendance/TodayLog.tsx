import { useTranslation } from 'react-i18next';
import { LogOut, Users } from 'lucide-react';
import { Card, EmptyState, IconButton, ListRow, SkeletonRow } from '../../components/ui';
import type { LogRow } from './hooks/useCheckIn';

function hhmm(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

/** Today's check-ins, newest first, with a quick "check out" on people still inside. */
export function TodayLog({ logs, loading, onCheckOut }: { logs: LogRow[]; loading: boolean; onCheckOut: (id: number) => void }) {
  const { t } = useTranslation();
  const today = logs.filter((l) => isToday(l.check_in_at));

  return (
    <Card padding="none">
      <div className="px-4 pt-4 pb-2">
        <h2 className="ak-section text-ak-ink">{t('checkin.today_list', "Today's check-ins")}</h2>
      </div>
      {loading ? (
        <div className="p-4 space-y-3">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : today.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title={t('checkin.none_today', 'No one has checked in yet today')}
        />
      ) : (
        <div>
          {today.map((log) => {
            const name = log.member ? `${log.member.first_name} ${log.member.last_name || ''}`.trim() : t('checkin.visitor', 'Visitor');
            const inside = !log.check_out_at;
            return (
              <ListRow
                key={log.id}
                divided
                title={name}
                subtitle={[log.member?.member_code, hhmm(log.check_in_at), log.check_out_at ? `→ ${hhmm(log.check_out_at)}` : null]
                  .filter(Boolean)
                  .join(' · ')}
                trailing={
                  inside ? (
                    <IconButton
                      label={t('checkin.check_out', 'Check out')}
                      icon={<LogOut className="w-4 h-4" />}
                      variant="ghost"
                      onClick={() => onCheckOut(log.id)}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </div>
      )}
    </Card>
  );
}
