import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dumbbell, Plus, Scale, Utensils } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { formatDate } from '../../lib/formatters';
import { Button, Card, EmptyState, ListRow, PageHeader, SkeletonCard, StatusPill } from '../../components/ui';
import { Line } from '../reports/charts/Line';
import { QuickLogSheet } from './QuickLogSheet';

interface DossierResponse {
  member: {
    id: number;
    first_name: string;
    last_name?: string;
    phone?: string;
    member_code?: string;
  };
  workout_plans: Array<{
    id: number;
    title: string;
    status: string;
    goal: string;
    days_per_week: number;
    end_date?: string;
    schedule?: Record<string, { day_name: string; is_rest_day: boolean; exercises?: Array<{ name: string; sets: number; reps: string }> }>;
  }>;
  diet_plans: Array<{
    id: number;
    title: string;
    status: string;
    dietary_preference: string;
    target_calories: number;
    meals?: Array<{ slot_name: string; time_hint?: string; items?: Array<{ food_name: string; quantity: string; calories?: number }> }>;
  }>;
  sessions: Array<{
    id: number;
    session_date: string;
    day_name?: string;
    status: string;
    exercises_completed?: Array<{ name?: string; weight_kg?: number; reps?: number }>;
  }>;
  progress_logs: Array<{
    id: number;
    log_date: string;
    weight_kg?: number | null;
    waist_cm?: number | null;
    body_fat_percent?: number | null;
  }>;
}

interface Props {
  memberId: number;
  onBack: () => void;
  onGivePlan?: (memberId: number, defaultTab?: 'workout' | 'diet') => void;
}

export const MemberFitness: React.FC<Props> = ({ memberId, onBack, onGivePlan }) => {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<DossierResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [logOpen, setLogOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get<DossierResponse>(`/trainer-portal/member/${memberId}/fitness`);
      setData(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        title={t('trainer.member_fitness', 'Member fitness')}
        description={t('common.no_data', 'Could not load member')}
      />
    );
  }

  const name = `${data.member.first_name} ${data.member.last_name || ''}`.trim();
  const activeWorkout = data.workout_plans.find((p) => p.status === 'active') || data.workout_plans[0] || null;
  const activeDiet = data.diet_plans.find((p) => p.status === 'active') || data.diet_plans[0] || null;

  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
  const todayDay = activeWorkout?.schedule?.[weekday];
  const workoutExercises = todayDay && !todayDay.is_rest_day ? todayDay.exercises || [] : [];

  const weightPoints = [...data.progress_logs]
    .reverse()
    .filter((l) => typeof l.weight_kg === 'number' || (l.weight_kg && !Number.isNaN(Number(l.weight_kg))))
    .map((l) => ({ label: l.log_date, value: Number(l.weight_kg) }));
  const latestLog = data.progress_logs[0] || null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={name}
        subtitle={`${data.member.member_code || ''} ${data.member.phone ? `· ${data.member.phone}` : ''}`.trim()}
        backTo={onBack}
        action={
          <Button
            size="sm"
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => onGivePlan?.(memberId)}
          >
            {t('trainer.give_plan', 'Give a plan')}
          </Button>
        }
      />

      {/* Workout card */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-ak-red" />
            <h3 className="ak-h3 font-bold text-ak-ink">{t('trainer.workout_plan', 'Workout')}</h3>
          </div>
          {activeWorkout ? (
            <StatusPill status="active" label={`${activeWorkout.days_per_week}d/wk`} />
          ) : (
            <StatusPill status="due" label={t('trainer.no_plan', 'No plan')} />
          )}
        </div>

        {!activeWorkout ? (
          <div className="space-y-3">
            <p className="ak-small text-ak-muted">{t('trainer.no_workout_yet', 'No active workout plan assigned yet.')}</p>
            {onGivePlan && (
              <Button variant="primary" fullWidth onClick={() => onGivePlan(memberId, 'workout')}>
                {t('trainer.give_plan', 'Give a plan')}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="ak-body font-semibold text-ak-ink">{activeWorkout.title}</div>
            {todayDay?.is_rest_day ? (
              <p className="ak-small text-ak-muted">{todayDay.day_name || 'Rest day today'}</p>
            ) : workoutExercises.length > 0 ? (
              <div className="divide-y divide-ak-line border-t border-ak-line pt-1">
                {workoutExercises.slice(0, 6).map((ex, i) => (
                  <ListRow
                    key={i}
                    title={ex.name}
                    trailing={<span className="ak-small font-semibold tabular-nums text-ak-ink-2">{ex.sets} × {ex.reps}</span>}
                  />
                ))}
              </div>
            ) : (
              <p className="ak-small text-ak-muted">
                <Link to="/workouts" className="text-ak-red underline">
                  {t('trainer.open_workouts', 'View full schedule')}
                </Link>
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Diet card */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-ak-green" />
            <h3 className="ak-h3 font-bold text-ak-ink">{t('trainer.diet_plan', 'Diet')}</h3>
          </div>
          {activeDiet && (
            <span className="ak-small text-ak-muted tabular-nums">~{activeDiet.target_calories} kcal</span>
          )}
        </div>

        {!activeDiet ? (
          <div className="space-y-3">
            <p className="ak-small text-ak-muted">{t('trainer.no_diet_yet', 'No active diet plan assigned yet.')}</p>
            {onGivePlan && (
              <Button variant="secondary" fullWidth onClick={() => onGivePlan(memberId, 'diet')}>
                {t('trainer.give_diet', 'Give a diet')}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="ak-body font-semibold text-ak-ink">{activeDiet.title}</div>
            <div className="divide-y divide-ak-line border-t border-ak-line pt-1">
              {(activeDiet.meals || []).map((slot, sIdx) => (
                <ListRow
                  key={sIdx}
                  title={slot.slot_name}
                  subtitle={(slot.items || []).map((i) => `${i.food_name} (${i.quantity})`).join(', ')}
                />
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Progress card */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-ak-ink-2" />
            <h3 className="ak-h3 font-bold text-ak-ink">{t('trainer.progress', 'Progress')}</h3>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setLogOpen(true)}>
            {t('trainer.log_progress', 'Log weight / waist')}
          </Button>
        </div>

        {weightPoints.length >= 2 && (
          <Line points={weightPoints} ariaLabel="Weight progress trend" />
        )}

        {latestLog ? (
          <div className="ak-small text-ak-muted tabular-nums">
            {formatDate(latestLog.log_date, i18n.language)}
            {latestLog.weight_kg ? ` · ${latestLog.weight_kg} kg` : ''}
            {latestLog.waist_cm ? ` · ${t('trainer.waist_short', 'Waist')} ${latestLog.waist_cm} cm` : ''}
          </div>
        ) : (
          <p className="ak-small text-ak-muted">{t('trainer.no_logs_yet', 'No weight logged yet.')}</p>
        )}
      </Card>

      <p className="ak-caption text-ak-muted text-center pt-1">
        {t('trainer.safety_disclaimer', 'General fitness guidance. If you have a health problem, ask a doctor first.')}
      </p>

      <QuickLogSheet
        open={logOpen}
        memberId={memberId}
        memberName={name}
        initialWeight={latestLog?.weight_kg}
        onClose={() => setLogOpen(false)}
        onSaved={load}
      />
    </div>
  );
};

export default MemberFitness;
