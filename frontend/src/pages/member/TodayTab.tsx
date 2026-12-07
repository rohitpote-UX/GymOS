import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  CreditCard,
  Droplets,
  Dumbbell,
  MessageCircle,
  Moon,
  Phone,
  Play,
  PlayCircle,
  Plus,
  QrCode,
  User,
  Utensils,
} from 'lucide-react';
import { Button, Card, ListRow, StatusPill } from '../../components/ui';
import { localName, mealTitle } from '../../lib/foodName';
import type { ActiveExerciseVideo, BootstrapPayload } from './types';

interface Props {
  data: BootstrapPayload;
  onStartWorkout: () => void;
  onSelectVideo: (video: ActiveExerciseVideo) => void;
  onIncrementWater: (amountMl: number, action?: 'add' | 'subtract') => void;
  onToggleMeal: (slot: string, current: boolean) => void;
  onOpenPass: () => void;
  onOpenPay: () => void;
  onOpenDietMore: () => void;
}

export const TodayTab: React.FC<Props> = ({
  data,
  onStartWorkout,
  onSelectVideo,
  onIncrementWater,
  onToggleMeal,
  onOpenPass,
  onOpenPay,
  onOpenDietMore,
}) => {
  const { t, i18n } = useTranslation();
  const { profile, today } = data;
  const workout = today.today_workout;
  const diet = today.today_diet;
  const trainer = today.trainer;
  const water = today.water;

  const hr = new Date().getHours();
  const greeting =
    hr < 12 ? t('fitness_dashboard.greeting_morning', 'Good morning')
      : hr < 17 ? t('fitness_dashboard.greeting_afternoon', 'Good afternoon')
      : t('fitness_dashboard.greeting_evening', 'Good evening');

  const statusKind = !profile.valid_today ? 'expired' : profile.days_left <= 7 ? 'ending' : 'active';
  const trainerDigits = (trainer?.phone || '').replace(/\D/g, '');
  const waHref = trainerDigits ? `https://wa.me/${trainerDigits.length === 10 ? `91${trainerDigits}` : trainerDigits}` : null;

  return (
    <div className="space-y-4">
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <StatusPill
                status={statusKind}
                dot
                label={
                  profile.valid_today
                    ? t('member_app.days_left', { count: profile.days_left, defaultValue: `${profile.days_left} days left` })
                    : t('fitness_dashboard.expired_member', 'Membership Expired')
                }
              />
              {profile.plan && <span className="ak-small text-ak-muted truncate">{profile.plan}</span>}
            </div>
            <h2 className="ak-h1 text-ak-ink truncate">{greeting}, {profile.first_name}</h2>
            <p className="ak-small text-ak-muted mt-0.5">
              {new Date().toLocaleDateString(i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-US', { weekday: 'long', day: 'numeric', month: 'short' })}
              {profile.branch_name ? ` · ${profile.branch_name}` : ''}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onOpenPass} icon={<QrCode className="w-4 h-4" />}>
            {t('member_app.tab_pass', 'Pass')}
          </Button>
        </div>

        {profile.due > 0 && (
          <div className="p-3 rounded-xl bg-ak-amber-tint border border-ak-line flex items-center justify-between gap-3">
            <p className="ak-small font-semibold text-ak-ink min-w-0">
              {t('member_app.total_due', 'Total Due')}:{' '}
              <span className="tabular-nums font-bold">₹{Number(profile.due).toLocaleString('en-IN')}</span>
            </p>
            <Button size="sm" onClick={onOpenPay} icon={<CreditCard className="w-4 h-4" />}>
              {t('member_app.pay_now', 'Pay Now')}
            </Button>
          </div>
        )}
      </Card>

      {/* Today's Workout Card */}
      <Card variant="surface" padding="md" className="space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-ak-red-tint text-ak-red flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="ak-small text-ak-muted block">
                {t('fitness_dashboard.todays_workout', "Today's Workout")}
              </span>
              <h3 className="ak-h2 text-ak-ink truncate">
                {workout?.day_name ||
                  (workout?.is_rest_day ? t('fitness_dashboard.rest_day', 'Rest & Recovery Day') : 'Workout Routine')}
              </h3>
              {workout && (
                <p className="ak-small text-ak-muted truncate">
                  {workout.plan_title} · {workout.exercises.length} {t('ui.exercises', 'exercises')}
                </p>
              )}
            </div>
          </div>

          {workout?.is_rest_day ? (
            <StatusPill status="frozen" label={t('fitness_dashboard.rest_day', 'Rest Day')} />
          ) : workout?.session?.status === 'completed' ? (
            <div className="flex items-center gap-2">
              <StatusPill
                status="paid"
                label={t('fitness_dashboard.workout_completed', 'Completed Today')}
              />
              <Button variant="secondary" size="sm" onClick={onStartWorkout}>
                {t('ui.logs', 'Logs')}
              </Button>
            </div>
          ) : workout && workout.exercises.length > 0 ? (
            <Button onClick={onStartWorkout} icon={<PlayCircle className="w-4 h-4" />}>
              {workout.session?.status === 'in_progress'
                ? t('fitness_dashboard.resume_workout', 'Resume Workout')
                : t('fitness_dashboard.start_workout', 'Start Workout')}
            </Button>
          ) : null}
        </div>

        {workout?.is_rest_day ? (
          <div className="p-4 rounded-xl bg-ak-sunken border border-ak-line text-center space-y-1.5">
            <Moon className="w-6 h-6 text-ak-muted mx-auto" />
            <p className="ak-small text-ak-ink-2">
              {t(
                'fitness_dashboard.rest_day_desc',
                'No workout scheduled for today. Focus on light stretching, hydration and rest.'
              )}
            </p>
          </div>
        ) : !workout || workout.exercises.length === 0 ? (
          <div className="p-4 rounded-xl bg-ak-sunken border border-ak-line text-center">
            <p className="ak-small text-ak-muted">
              {t('ui.no_workout_scheduled_for_today', 'No workout scheduled for today. Check with your trainer.')}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {workout.exercises.map((item, idx) => (
              <div key={idx} className="p-3 bg-ak-surface flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="ak-body font-semibold text-ak-ink truncate">
                    {idx + 1}. {item.name}
                  </p>
                  <p className="ak-small text-ak-muted tabular-nums">
                    {item.sets} {t('ui.sets_2', 'sets ×')} {item.reps}
                    {item.target_weight_kg ? ` · ${item.target_weight_kg} kg` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Play className="w-3.5 h-3.5 text-ak-red" />}
                  onClick={() =>
                    onSelectVideo({
                      name: item.name,
                      video_url: item.video_url || item.video_info?.embed_url,
                      has_playable_video: item.has_playable_video,
                      video_source: item.video_source,
                      video_source_label: item.video_source_label,
                      instructions: item.video_info?.instructions,
                      safety_notes: item.video_info?.safety_notes,
                    })
                  }
                >
                  {t('ui.form', 'Form')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Water & Today's Meals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Water Card */}
        <Card variant="surface" padding="md" className="space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-ak-info" />
                <span className="ak-body font-semibold text-ak-ink">
                  {t('fitness_dashboard.water_tracker', 'Water Tracker')}
                </span>
              </div>
              <span className="ak-small font-semibold text-ak-ink tabular-nums">
                {water.percent}%
              </span>
            </div>

            <div className="text-center py-2">
              <div className="ak-h1 tabular-nums text-ak-ink">
                {water.consumed_ml.toLocaleString('en-IN')}{' '}
                <span className="ak-small font-normal text-ak-muted">/ {water.target_ml} ml</span>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-ak-sunken overflow-hidden">
              <div
                className="h-full bg-ak-info rounded-full transition-all"
                style={{ width: `${Math.min(100, water.percent)}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => onIncrementWater(250, 'add')}
              icon={<Plus className="w-4 h-4" />}
            >
              {t('fitness_dashboard.add_water_250', '+250 ml')}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" size="sm" onClick={() => onIncrementWater(500, 'add')}>
                {t('ui.500_ml', '+500 ml')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onIncrementWater(250, 'subtract')}>
                {t('ui.250_ml', '-250 ml')}
              </Button>
            </div>
          </div>
        </Card>

        {/* Meals Checklist Card */}
        <Card variant="surface" padding="md" className="md:col-span-2 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Utensils className="w-5 h-5 text-ak-green shrink-0" />
              <div className="min-w-0">
                <h3 className="ak-body font-semibold text-ak-ink truncate">
                  {diet?.title || t('fitness_dashboard.todays_diet', "Today's Nutrition")}
                </h3>
                {diet && (
                  <p className="ak-small text-ak-muted tabular-nums">
                    {diet.target_calories} {t('ui.kcal_p', 'kcal · P')} {diet.target_protein_g}g · C{' '}
                    {diet.target_carbs_g}g · F {diet.target_fat_g}g
                  </p>
                )}
              </div>
            </div>
            {diet && (
              <Button variant="ghost" size="sm" onClick={onOpenDietMore}>
                {t('member_app.weekly_diet_btn', 'Full Diet Schedule')}
              </Button>
            )}
          </div>

          {!diet || diet.meals.length === 0 ? (
            <div className="p-4 rounded-xl bg-ak-sunken border border-ak-line text-center">
              <p className="ak-small text-ak-muted">{t('ui.no_meal_schedule_assigned_today', 'No meal schedule assigned today.')}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
              {diet.meals.map((slot) => (
                <ListRow
                  key={slot.slot}
                  onClick={() => onToggleMeal(slot.slot, slot.is_completed)}
                  leading={
                    <CheckCircle2
                      className={`w-5 h-5 ${slot.is_completed ? 'text-ak-green' : 'text-ak-muted'}`}
                    />
                  }
                  title={mealTitle(slot, t)}
                  subtitle={`${slot.time} · ${slot.items.map((i) => localName(i)).join(', ')}`}
                  trailing={
                    <StatusPill
                      status={slot.is_completed ? 'paid' : 'frozen'}
                      label={slot.is_completed ? 'Done' : 'Pending'}
                    />
                  }
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Personal Trainer Card */}
      {trainer && (
        <Card variant="surface" padding="md">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-ak-sunken border border-ak-line flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-ak-ink-2" />
              </div>
              <div className="min-w-0">
                <span className="ak-small text-ak-muted block">
                  {t('fitness_dashboard.my_trainer', 'My Personal Trainer')}
                </span>
                <h3 className="ak-body font-semibold text-ak-ink truncate">{trainer.name}</h3>
                <p className="ak-small text-ak-muted truncate">
                  {trainer.specialization || 'Coach'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {waHref && (
                <a href={waHref} target="_blank" rel="noreferrer">
                  <Button variant="secondary" size="sm" icon={<MessageCircle className="w-4 h-4" />}>
                    WhatsApp
                  </Button>
                </a>
              )}
              {trainer.phone && (
                <a href={`tel:${trainer.phone}`}>
                  <Button variant="secondary" size="sm" icon={<Phone className="w-4 h-4" />}>
                    {t('ui.call', 'Call')}
                  </Button>
                </a>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};

export default TodayTab;
