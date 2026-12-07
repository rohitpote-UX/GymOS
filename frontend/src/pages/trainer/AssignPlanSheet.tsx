import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Sheet, StepHeader } from '../../components/ui';
import { DIET_PREFS, LEVELS, UI_GOALS, type Level, type UiGoalKey } from './goals';
import { DietPreview, WorkoutPreview, type DietTpl, type Suggestion, type WorkoutTpl } from './PlanPreview';

type Kind = 'workout' | 'diet';

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="ak-small font-semibold text-ak-ink-2">{label}</p>
      {children}
    </div>
  );
}

interface Props {
  open: boolean;
  memberIds: number[];
  defaultIncludeWorkout?: boolean;
  defaultIncludeDiet?: boolean;
  onClose: () => void;
  onAssigned: () => void;
}

/** Goal → level & food → preview → assign. Works for one member or many. */
export function AssignPlanSheet({ open, memberIds, defaultIncludeWorkout = true, defaultIncludeDiet = true, onClose, onAssigned }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [goal, setGoal] = useState<UiGoalKey>('lose_fat');
  const [level, setLevel] = useState<Level>('beginner');
  const [days, setDays] = useState(3);
  const [pref, setPref] = useState<string>('vegetarian');
  const [budget, setBudget] = useState(false);
  const [replace, setReplace] = useState(true);

  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [workout, setWorkout] = useState<WorkoutTpl | null>(null);
  const [diet, setDiet] = useState<DietTpl | null>(null);
  const [assigning, setAssigning] = useState(false);

  // Fresh start each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSuggestion(null);
    setKinds([...(defaultIncludeWorkout ? (['workout'] as Kind[]) : []), ...(defaultIncludeDiet ? (['diet'] as Kind[]) : [])]);
  }, [open, defaultIncludeWorkout, defaultIncludeDiet]);

  const wantWorkout = kinds.includes('workout');
  const wantDiet = kinds.includes('diet');
  const single = memberIds.length === 1 ? memberIds[0] : null;

  const preview = async () => {
    setLoading(true);
    try {
      const res = await api.get<Suggestion>('/fitness/suggest', {
        params: {
          goal,
          level,
          days,
          preference: pref,
          budget: budget ? 1 : 0,
          workout: wantWorkout ? 1 : 0,
          diet: wantDiet ? 1 : 0,
        },
      });
      setSuggestion(res.data);
      setWorkout(res.data.workout?.template ?? null);
      setDiet(res.data.diet?.template ?? null);
      setStep(3);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const assign = async () => {
    setAssigning(true);
    try {
      let created = 0;
      let skipped = 0;
      const jobs: Array<[string, number]> = [];
      if (wantWorkout && workout) jobs.push(['/workout-plans/bulk-assign', workout.id]);
      if (wantDiet && diet) jobs.push(['/diet-plans/bulk-assign', diet.id]);
      for (const [url, templateId] of jobs) {
        const res = await api.post<{ created: number; skipped: number }>(url, {
          template_id: templateId,
          member_ids: memberIds,
          replace,
        });
        created += res.data.created;
        skipped += res.data.skipped;
      }
      if (created > 0)
        toast.success(
          t('trainer.plan_given', 'Plan given to {{count}} member(s)', {
            count: memberIds.length,
          }),
        );
      if (skipped > 0) toast.info(t('trainer.plan_skipped_n', '{{count}} skipped: they already have an active plan', { count: skipped }));
      onAssigned();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const editFirst = (path: 'workouts' | 'diets', templateId: number) => {
    onClose();
    navigate(`/${path}?template_id=${templateId}&member_id=${single}`);
  };

  const titles = {
    1: t('trainer.step_goal', 'Pick a goal'),
    2: t('trainer.step_options', 'Level & food'),
    3: t('trainer.step_preview', 'Check & give'),
  } as const;

  return (
    <Sheet open={open} onClose={onClose} title={t('trainer.give_plan', 'Give a plan')}>
      <div className="space-y-4">
        <StepHeader step={step} total={3} title={titles[step]} onBack={step > 1 ? () => setStep(step === 3 ? 2 : 1) : undefined} />

        {step === 1 && (
          <div className="space-y-4">
            <Group label={t('trainer.what_to_give', 'What to give')}>
              <ChoiceChips
                multiple
                label={t('trainer.what_to_give', 'What to give')}
                value={kinds}
                onChange={(v) => setKinds(v)}
                options={[
                  {
                    value: 'workout' as Kind,
                    label: t('trainer.workout_plan', 'Workout'),
                  },
                  {
                    value: 'diet' as Kind,
                    label: t('trainer.diet_plan', 'Diet'),
                  },
                ]}
              />
            </Group>
            <div className="grid grid-cols-2 gap-2.5">
              {UI_GOALS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  disabled={kinds.length === 0}
                  onClick={() => {
                    setGoal(g.key);
                    if (g.key === 'senior' || g.key === 'beginner') setLevel('beginner');
                    setStep(2);
                  }}
                  className={`p-4 min-h-14 rounded-2xl border text-left ak-body font-bold text-ak-ink transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    goal === g.key ? 'bg-ak-sunken border-ak-red-solid' : 'bg-ak-surface border-ak-line hover:bg-ak-sunken'
                  }`}
                >
                  {t(g.labelKey, g.fallback)}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            {wantWorkout && (
              <>
                <Group label={t('trainer.level_label', 'Level')}>
                  <ChoiceChips
                    label={t('trainer.level_label', 'Level')}
                    value={level}
                    onChange={(v) => setLevel(v)}
                    options={LEVELS.map((l) => ({
                      value: l,
                      label: t(`trainer.level_${l}`, l),
                    }))}
                  />
                </Group>
                <Group label={t('trainer.days_label', 'Days a week')}>
                  <ChoiceChips
                    label={t('trainer.days_label', 'Days a week')}
                    value={days}
                    onChange={(v) => setDays(v)}
                    options={[3, 4, 5, 6].map((d) => ({
                      value: d,
                      label: String(d),
                    }))}
                  />
                </Group>
              </>
            )}
            {wantDiet && (
              <>
                <Group label={t('trainer.food_label', 'Food')}>
                  <ChoiceChips
                    label={t('trainer.food_label', 'Food')}
                    value={pref}
                    onChange={(v) => setPref(v)}
                    options={DIET_PREFS.map((p) => ({
                      value: p.value,
                      label: t(p.labelKey, p.fallback),
                    }))}
                  />
                </Group>
                <Group label={t('trainer.budget_label', 'Food budget')}>
                  <ChoiceChips
                    label={t('trainer.budget_label', 'Food budget')}
                    value={budget ? 'budget' : 'regular'}
                    onChange={(v) => setBudget(v === 'budget')}
                    options={[
                      {
                        value: 'regular',
                        label: t('trainer.budget_standard', 'Regular'),
                      },
                      {
                        value: 'budget',
                        label: t('trainer.budget_friendly', 'Low budget'),
                      },
                    ]}
                  />
                </Group>
              </>
            )}
            <Button size="lg" fullWidth loading={loading} onClick={preview}>
              {t('trainer.see_plan', 'See plan')}
            </Button>
          </div>
        )}

        {step === 3 && suggestion && (
          <div className="space-y-4">
            {wantWorkout && (
              <WorkoutPreview
                suggestion={suggestion}
                selected={workout}
                onSelect={(id) => setWorkout(suggestion.workout_options.find((w) => w.id === id) ?? null)}
                onEdit={single && workout ? () => editFirst('workouts', workout.id) : undefined}
              />
            )}
            {wantDiet && (
              <DietPreview
                suggestion={suggestion}
                selected={diet}
                onSelect={(id) => setDiet(suggestion.diet_options.find((d) => d.id === id) ?? null)}
                onEdit={single && diet ? () => editFirst('diets', diet.id) : undefined}
              />
            )}

            <label className="flex items-center gap-2 min-h-11 ak-small text-ak-ink-2 cursor-pointer">
              <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="w-5 h-5 rounded" />
              <span>{t('trainer.replace_active', 'Replace their current plan')}</span>
            </label>

            <Button size="lg" fullWidth loading={assigning} disabled={!(wantWorkout && workout) && !(wantDiet && diet)} onClick={assign}>
              {memberIds.length > 1
                ? t('trainer.give_to_n', 'Give to {{count}} members', {
                    count: memberIds.length,
                  })
                : t('trainer.give_btn', 'Give plan')}
            </Button>

            <p className="ak-tiny text-ak-muted text-center">
              {t('trainer.safety_disclaimer', 'General fitness guidance. If the member has a health problem, ask a doctor first.')}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default AssignPlanSheet;
