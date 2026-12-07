import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Star, Timer } from 'lucide-react';
import { errorMessage } from '../../../api/client';
import { Button, Field, Sheet } from '../../../components/ui';
import type { TodayWorkoutData } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  workout: TodayWorkoutData;
  onLogSet: (payload: {
    workout_plan_id: number;
    day_name: string;
    exercise_name: string;
    set_number: number;
    reps: number;
    weight_kg: number;
  }) => Promise<void>;
  onComplete: (payload: {
    workout_plan_id: number;
    day_name: string;
    duration_minutes: number;
    rating: number;
    notes: string;
  }) => Promise<void>;
}

export const WorkoutStepper: React.FC<Props> = ({
  open,
  onClose,
  workout,
  onLogSet,
  onComplete,
}) => {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(0);
  const [activeName, setActiveName] = useState(workout.exercises[0]?.name || '');
  const [setNum, setSetNum] = useState(1);
  const [reps, setReps] = useState(10);
  const [weight, setWeight] = useState(workout.exercises[0]?.target_weight_kg || 40);
  const [restSeconds, setRestSeconds] = useState(60);
  const [restInitial, setRestInitial] = useState(60);
  const [restRunning, setRestRunning] = useState(false);

  const [duration, setDuration] = useState(45);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [savingSet, setSavingSet] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const first = workout.exercises[0];
    setActiveIdx(0);
    setActiveName(first?.name || '');
    setWeight(first?.target_weight_kg || 40);
    setSetNum(1);
    setErrMsg(null);
  }, [open, workout]);

  useEffect(() => {
    if (!restRunning || restSeconds <= 0) {
      if (restSeconds === 0 && restRunning) setRestRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setRestSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSeconds]);

  const handleRecordSet = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSavingSet(true);
    try {
      await onLogSet({
        workout_plan_id: workout.plan_id,
        day_name: workout.day_name,
        exercise_name: activeName || workout.exercises[activeIdx]?.name || 'Exercise',
        set_number: setNum,
        reps: Number(reps),
        weight_kg: Number(weight),
      });
      const nextRest = workout.exercises[activeIdx]?.rest_seconds || 60;
      setRestInitial(nextRest);
      setRestSeconds(nextRest);
      setRestRunning(true);
      setSetNum((n) => n + 1);
    } catch (err) {
      setErrMsg(errorMessage(err));
    } finally {
      setSavingSet(false);
    }
  };

  const handleFinish = async () => {
    setErrMsg(null);
    setFinishing(true);
    try {
      await onComplete({
        workout_plan_id: workout.plan_id,
        day_name: workout.day_name,
        duration_minutes: Number(duration),
        rating: Number(rating),
        notes: feedback,
      });
      onClose();
    } catch (err) {
      setErrMsg(errorMessage(err));
    } finally {
      setFinishing(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={workout.day_name} subtitle={workout.plan_title}>
      <div className="space-y-4">
        {errMsg && (
          <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
            {errMsg}
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-ak-sunken border border-ak-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl ${
                restRunning ? 'bg-ak-red-solid text-white' : 'bg-ak-surface text-ak-muted'
              }`}
            >
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <span className="ak-small text-ak-muted block">{t('ui.rest_timer', 'Rest Timer')}</span>
              <span className="ak-h2 tabular-nums text-ak-ink">
                {Math.floor(restSeconds / 60)}:{String(restSeconds % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setRestRunning((v) => !v)}>
              {restRunning ? 'Pause' : 'Start'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRestSeconds(restInitial);
                setRestRunning(false);
              }}
              aria-label={t('ui.reset_rest_timer', 'Reset rest timer')}
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <form onSubmit={handleRecordSet} className="p-4 rounded-2xl bg-ak-red-tint border border-ak-line space-y-3">
          <div className="space-y-1.5">
            <label className="ak-small font-semibold text-ak-ink-2 block">{t('ui.exercise', 'Exercise')}</label>
            <select
              value={activeName}
              onChange={(e) => {
                setActiveName(e.target.value);
                const idx = workout.exercises.findIndex((x) => x.name === e.target.value);
                if (idx >= 0) {
                  setActiveIdx(idx);
                  setWeight(workout.exercises[idx].target_weight_kg || 40);
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-ak-surface border border-ak-line text-sm font-semibold text-ak-ink"
            >
              {workout.exercises.map((item, i) => (
                <option key={i} value={item.name}>
                  {i + 1}. {item.name} ({item.sets} {t('ui.sets', 'sets)')}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field
              label={t('ui.set', 'Set')}
              type="number"
              min={1}
              value={setNum}
              onChange={(e) => setSetNum(Number(e.target.value))}
            />
            <Field
              label={t('ui.reps', 'Reps')}
              type="number"
              min={1}
              value={reps}
              onChange={(e) => setReps(Number(e.target.value))}
            />
            <Field
              label="Kg"
              type="number"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
            />
          </div>

          <Button type="submit" fullWidth loading={savingSet} icon={<CheckCircle2 className="w-4 h-4" />}>
            {t('ui.record_set', 'Record Set')}
          </Button>
        </form>

        <div className="space-y-2">
          {workout.exercises.map((item, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-sm ${
                item.name === activeName
                  ? 'bg-ak-red-tint border-ak-red'
                  : 'bg-ak-surface border-ak-line'
              }`}
            >
              <span className="font-semibold text-ak-ink truncate">{item.name}</span>
              <span className="ak-small font-semibold text-ak-red tabular-nums shrink-0">
                {item.sets} x {item.reps}
              </span>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-ak-sunken border border-ak-line space-y-3">
          <div className="grid grid-cols-2 gap-3 items-end">
            <Field
              label={t('ui.minutes', 'Minutes')}
              type="number"
              min={5}
              max={240}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            />
            <div>
              <span className="ak-small font-semibold text-ak-ink-2 block mb-1.5">{t('ui.rating', 'Rating')}</span>
              <div className="flex items-center gap-1 min-h-[48px]">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`p-1 cursor-pointer ${rating >= star ? 'text-ak-amber' : 'text-ak-muted'}`}
                    aria-label={`Rate ${star}`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Field
            label={t('ui.notes', 'Notes')}
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder={t('ui.how_did_it_feel_today', 'How did it feel today?')}
          />

          <Button
            fullWidth
            size="lg"
            loading={finishing}
            onClick={handleFinish}
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            {t('ui.mark_workout_complete', 'Mark Workout Complete')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
};

export default WorkoutStepper;
