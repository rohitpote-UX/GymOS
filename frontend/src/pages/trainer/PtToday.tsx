import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Card, EmptyState, ListRow, SkeletonCard, StatusPill } from '../../components/ui';
import { money } from '../../lib/formatters';
import type { PtSessionItem, TrainerMetrics } from './types';

/** "07:30:00" → "7:30 am" in the user's locale. */
function clock(time?: string | null): string {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h)) return '';
  const d = new Date();
  d.setHours(h, m || 0, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

interface Props {
  sessions: PtSessionItem[];
  metrics: TrainerMetrics | null;
  loading: boolean;
  showTrainer: boolean;
  onChanged: () => void;
}

/** Today's PT sessions with one-tap "Done", sessions left in the package, and this month's count and earnings. */
export function PtToday({ sessions, metrics, loading, showTrainer, onChanged }: Props) {
  const { t, i18n } = useTranslation();
  const [busyId, setBusyId] = useState<number | null>(null);

  const markDone = async (id: number) => {
    setBusyId(id);
    try {
      await api.post(`/trainer-portal/sessions/${id}/complete`, { status: 'completed' });
      toast.success(t('trainer.pt_marked', 'Session marked done'));
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="ak-section text-ak-ink">{t('trainer.today_pt', 'PT today')}</h2>
        {metrics && (
          <p className="ak-small text-ak-muted">
            {t('trainer.month_pt', 'This month: {{count}} done · {{amount}}', {
              count: metrics.completed_sessions_month,
              amount: money(metrics.session_earnings_month, i18n.language),
            })}
          </p>
        )}
      </div>

      {loading && sessions.length === 0 ? (
        <SkeletonCard />
      ) : sessions.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="w-6 h-6" />} title={t('trainer.no_pt_today', 'No PT sessions today')} />
      ) : (
        <Card padding="none" className="overflow-hidden">
          {sessions.map((s) => {
            const name = s.member ? `${s.member.first_name} ${s.member.last_name || ''}`.trim() : t('trainer.member', 'Member');
            const left =
              s.sessions_left == null
                ? null
                : s.sessions_left === 0
                  ? t('trainer.pt_none_left', 'No sessions left')
                  : t('trainer.pt_left', '{{count}} left', { count: s.sessions_left });
            const subtitle = [clock(s.start_time), left, showTrainer ? s.trainer?.name : null].filter(Boolean).join(' · ');
            return (
              <ListRow
                key={s.id}
                divided
                title={name}
                subtitle={subtitle}
                trailing={
                  s.status === 'scheduled' ? (
                    <Button size="sm" loading={busyId === s.id} onClick={() => markDone(s.id)}>
                      {t('trainer.pt_done', 'Done')}
                    </Button>
                  ) : (
                    <StatusPill
                      status={s.status === 'completed' ? 'paid' : 'expired'}
                      label={t(`trainer.pt_status_${s.status}`, s.status.replace('_', ' '))}
                    />
                  )
                }
              />
            );
          })}
        </Card>
      )}
    </section>
  );
}
