import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Flame, Plus, Target, TrendingUp } from 'lucide-react';
import { Button, Card, SkeletonCard } from '../../components/ui';
import type { AttendanceStats, ProgressLogItem } from './types';

interface Props {
  weekVisits: number;
  weekTarget: number;
  streak: number;
  attendance: AttendanceStats | null;
  progressLogs: ProgressLogItem[] | null;
  onEnsureLoaded: () => void;
  onUpdateWeeklyGoal: (days: number) => void;
  onOpenRecord: () => void;
}

export const ProgressTab: React.FC<Props> = ({
  weekVisits,
  weekTarget,
  streak,
  attendance,
  progressLogs,
  onEnsureLoaded,
  onUpdateWeeklyGoal,
  onOpenRecord,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    onEnsureLoaded();
  }, [onEnsureLoaded]);

  const pct = Math.min(100, Math.round((weekVisits / Math.max(1, weekTarget)) * 100));
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (pct / 100) * circ;

  // Month calendar matrix
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIdx = new Date(year, month, 1).getDay();
  const visitedSet = new Set(attendance?.visited_dates || []);
  const dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  // Weight trend SVG points (last 6 logs with weight, chronological)
  const weightPoints = (progressLogs || [])
    .filter((l) => typeof l.weight_kg === 'number' && Number(l.weight_kg) > 0)
    .slice(0, 6)
    .reverse();

  const latestWeight = weightPoints[weightPoints.length - 1]?.weight_kg;
  const firstWeight = weightPoints[0]?.weight_kg;
  const weightDelta =
    latestWeight !== undefined && firstWeight !== undefined && weightPoints.length > 1
      ? Number((latestWeight - firstWeight).toFixed(1))
      : null;

  const renderWeightChart = () => {
    if (weightPoints.length < 2) return null;
    const weights = weightPoints.map((p) => Number(p.weight_kg));
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const w = 280;
    const h = 84;
    const coords = weightPoints.map((p, i) => {
      const x = 14 + (i * (w - 28)) / Math.max(1, weightPoints.length - 1);
      const y = h - 14 - ((Number(p.weight_kg) - minW) / Math.max(0.1, maxW - minW)) * (h - 28);
      return { x, y, val: p.weight_kg, date: p.log_date };
    });
    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

    return (
      <div className="pt-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
          <polyline
            fill="none"
            stroke="var(--ak-red)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
          {coords.map((c, idx) => (
            <circle key={idx} cx={c.x} cy={c.y} r="4" fill="var(--ak-red)" />
          ))}
        </svg>
        <div className="flex justify-between ak-small text-ak-muted tabular-nums">
          <span>{weightPoints[0].log_date}</span>
          <span>{weightPoints[weightPoints.length - 1].log_date}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Weekly Habit Ring & Streak */}
      <Card variant="surface" padding="md" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={r}
                  fill="none"
                  stroke="var(--ak-line)"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={r}
                  fill="none"
                  stroke="var(--ak-red)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <span className="absolute ak-body font-bold tabular-nums text-ak-ink">
                {weekVisits}/{weekTarget}
              </span>
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-ak-muted ak-small">
                <Target className="w-4 h-4 text-ak-red" />
                <span>{t('member_app.weekly_goal', 'Weekly Goal')}</span>
              </div>
              <h2 className="ak-h2 text-ak-ink tabular-nums">
                {t('member_app.visits_this_week', {
                  count: weekVisits,
                  target: weekTarget,
                  defaultValue: `${weekVisits} of ${weekTarget} days`,
                })}
              </h2>
              <div className="inline-flex items-center gap-1 ak-small font-semibold text-ak-amber">
                <Flame className="w-4 h-4" />
                <span>
                  {t('member_app.gentle_streak', {
                    count: streak,
                    defaultValue: `${streak} day streak`,
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-ak-line flex-wrap">
          <span className="ak-small text-ak-muted">
            {t('member_app.weekly_target_days', 'Days per week')}
          </span>
          <div className="flex items-center gap-1.5">
            {[2, 3, 4, 5, 6].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onUpdateWeeklyGoal(d)}
                className={`min-w-[40px] min-h-[40px] rounded-xl ak-small font-bold tabular-nums border cursor-pointer transition-colors ${
                  weekTarget === d
                    ? 'bg-ak-red-solid text-white border-transparent'
                    : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Weight Trend & Record Button */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-ak-red" />
            <div>
              <h3 className="ak-body font-semibold text-ak-ink">
                {t('member_app.weight_trend', 'Weight Trend')}
              </h3>
              {latestWeight !== undefined && (
                <p className="ak-small text-ak-muted tabular-nums">
                  {latestWeight} kg
                  {weightDelta !== null
                    ? ` (${weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg)`
                    : ''}
                </p>
              )}
            </div>
          </div>
          <Button size="sm" onClick={onOpenRecord} icon={<Plus className="w-4 h-4" />}>
            {t('member_app.add_todays_weight', "Add today's weight")}
          </Button>
        </div>

        {progressLogs === null ? (
          <SkeletonCard />
        ) : weightPoints.length >= 2 ? (
          renderWeightChart()
        ) : (
          <p className="ak-small text-ak-muted py-2">
            {t('ui.log_at_least_2_weights', 'Log at least 2 weights to see your trend chart.')}
          </p>
        )}

        {progressLogs && progressLogs.length > 0 && (
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {progressLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="p-3 bg-ak-surface flex items-center justify-between gap-2 ak-small">
                <span className="font-semibold text-ak-ink tabular-nums">{log.log_date}</span>
                <span className="text-ak-ink-2 tabular-nums">
                  {log.weight_kg ? `${log.weight_kg} kg` : '—'}
                  {log.waist_cm ? ` · Waist ${log.waist_cm}cm` : ''}
                  {log.body_fat_percent ? ` · ${log.body_fat_percent}% fat` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Month Visit Calendar */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="ak-body font-semibold text-ak-ink">
            {t('fitness_dashboard.monthly_attendance', 'Monthly Attendance')}
          </h3>
          <span className="ak-small font-semibold text-ak-muted tabular-nums">
            {attendance?.total_visits_this_month ?? 0} {t('ui.visits', 'visits')}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center ak-small font-semibold text-ak-muted">
          {dayLabels.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstDayIdx }).map((_, idx) => (
            <div key={`pad-${idx}`} className="h-9" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const d = idx + 1;
            const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const visited = visitedSet.has(dStr);
            const isToday = d === now.getDate();
            return (
              <div
                key={d}
                className={`h-9 rounded-xl flex items-center justify-center ak-small font-semibold tabular-nums ${
                  visited
                    ? 'bg-ak-red-solid text-white'
                    : isToday
                    ? 'bg-ak-red-tint text-ak-red border border-ak-red'
                    : 'bg-ak-sunken text-ak-muted'
                }`}
              >
                {d}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

export default ProgressTab;
