import { useTranslation } from 'react-i18next';
import React from 'react';
import { Calendar, Dumbbell, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { DAYS_OF_WEEK, type DaySchedule, type ExerciseItem, type MemberOption } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  editingPlanId: number | null;
  members: MemberOption[];
  selectedMemberId: number | '';
  setSelectedMemberId: (id: number | '') => void;
  planTitle: string;
  setPlanTitle: (v: string) => void;
  planGoal: string;
  setPlanGoal: (v: string) => void;
  planDifficulty: 'beginner' | 'intermediate' | 'advanced';
  setPlanDifficulty: (v: 'beginner' | 'intermediate' | 'advanced') => void;
  planDaysPerWeek: number;
  setPlanDaysPerWeek: (v: number) => void;
  planStartDate: string;
  setPlanStartDate: (v: string) => void;
  planEndDate: string;
  setPlanEndDate: (v: string) => void;
  planSchedule: Record<string, DaySchedule>;
  setPlanSchedule: (v: Record<string, DaySchedule>) => void;
  planNotes: string;
  setPlanNotes: (v: string) => void;
  savingPlan: boolean;
  onOpenTemplates: () => void;
  onAddExercise: (dayKey: string) => void;
  onRemoveExercise: (dayKey: string, idx: number) => void;
  onUpdateExercise: (dayKey: string, idx: number, field: keyof ExerciseItem, value: any) => void;
  onSavePlan: (asDraft: boolean) => void;
}

export const WorkoutBuilderModal: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  if (!p.open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-500/10 text-ak-red">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {p.editingPlanId ? 'Edit Workout Routine' : 'Build Personalized Workout Plan'}
              </h2>
              <p className="text-xs text-slate-400">
                {p.editingPlanId
                  ? 'Saving an active plan will automatically archive the previous version for audit history.'
                  : 'Choose member, set goals, and build weekly Mon-Sun routines with sets & reps.'}
              </p>
            </div>
          </div>
          <button onClick={p.onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t('fit.save_time_start_from_ready', 'Save time: Start from ready-made starting routines (PPL, Beginner, HIIT)')}</span>
          </div>
          <button onClick={p.onOpenTemplates} className="px-3 py-1.5 rounded-xl bg-ak-surface border border-ak-line text-ak-ink font-bold hover:bg-ak-sunken cursor-pointer shrink-0">
            {t('fit.load_from_template', 'Load From Template')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.assigned_member', 'Assigned Member *')}</label>
            <select
              value={p.selectedMemberId}
              onChange={(e) => p.setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
              disabled={!!p.editingPlanId}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red"
            >
              <option value="">{t('fit.select_member', 'Select Member...')}</option>
              {p.members.map((m) => (
                <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.member_code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.routine_title', 'Routine Title *')}</label>
            <input type="text" value={p.planTitle} onChange={(e) => p.setPlanTitle(e.target.value)} placeholder={t('fit.e_g_4_day_hypertrophy', 'e.g. 4-Day Hypertrophy Routine')} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.primary_goal_2', 'Primary Goal *')}</label>
            <select value={p.planGoal} onChange={(e) => p.setPlanGoal(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red">
              <option value="muscle_hypertrophy">{t('fit.muscle_hypertrophy_muscle_gain', 'Muscle Hypertrophy (Muscle Gain)')}</option>
              <option value="fat_loss">{t('fit.fat_loss_conditioning', 'Fat Loss & Conditioning')}</option>
              <option value="strength_conditioning">{t('fit.raw_strength_powerlifting', 'Raw Strength (Powerlifting)')}</option>
              <option value="general_fitness">{t('fit.general_fitness_mobility', 'General Fitness & Mobility')}</option>
              <option value="rehab">{t('fit.post_injury_rehab', 'Post-Injury Rehab')}</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.difficulty_level', 'Difficulty Level')}</label>
            <select value={p.planDifficulty} onChange={(e) => p.setPlanDifficulty(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red">
              <option value="beginner">{t('fit.beginner', 'Beginner')}</option>
              <option value="intermediate">{t('fit.intermediate', 'Intermediate')}</option>
              <option value="advanced">{t('fit.advanced', 'Advanced')}</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.days_per_week', 'Days Per Week')}</label>
            <input type="number" min={1} max={7} value={p.planDaysPerWeek} onChange={(e) => p.setPlanDaysPerWeek(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.plan_duration_start_end', 'Plan Duration (Start - End)')}</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={p.planStartDate} onChange={(e) => p.setPlanStartDate(e.target.value)} className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
              <input type="date" value={p.planEndDate} onChange={(e) => p.setPlanEndDate(e.target.value)} className="w-full px-2 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-ak-line">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-ak-red" />
              <span>{t('fit.weekly_schedule_monday_to_sunday', 'Weekly Schedule (Monday to Sunday)')}</span>
            </h3>
            <p className="text-[13px] text-slate-400">{t('fit.configure_exercises_sets_reps_and', 'Configure exercises, sets, reps and target weights for each day.')}</p>
          </div>

          <div className="space-y-3">
            {DAYS_OF_WEEK.map((dayKey) => {
              const day = p.planSchedule[dayKey] || { day_name: `${dayKey} Routine`, is_rest_day: false, exercises: [] };
              return (
                <div key={dayKey} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300 w-24">{dayKey}</span>
                      <input
                        type="text"
                        value={day.day_name}
                        onChange={(e) => p.setPlanSchedule({ ...p.planSchedule, [dayKey]: { ...day, day_name: e.target.value } })}
                        placeholder={t('fit.e_g_chest_triceps', 'e.g. Chest & Triceps')}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-ak-chalk border border-slate-300 dark:border-ak-line text-xs font-semibold flex-1 max-w-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={day.is_rest_day}
                          onChange={(e) => p.setPlanSchedule({ ...p.planSchedule, [dayKey]: { ...day, is_rest_day: e.target.checked } })}
                          className="rounded text-ak-red"
                        />
                        <span>{t('fit.rest_day', 'Rest Day')}</span>
                      </label>
                      {!day.is_rest_day && (
                        <button type="button" onClick={() => p.onAddExercise(dayKey)} className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer">
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('fit.add_exercise', 'Add Exercise')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {!day.is_rest_day && (
                    <div className="space-y-2 pt-2">
                      {!day.exercises || day.exercises.length === 0 ? (
                        <p className="text-[13px] text-slate-400 italic">{t('fit.no_exercises_added_yet_tap', 'No exercises added yet. Tap "Add Exercise".')}</p>
                      ) : (
                        day.exercises.map((item, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-4">
                              <input type="text" value={item.name} onChange={(e) => p.onUpdateExercise(dayKey, idx, 'name', e.target.value)} placeholder={t('fit.exercise_name', 'Exercise name')} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-bold" />
                            </div>
                            <div className="sm:col-span-2 flex items-center gap-1">
                              <span className="text-[13px] text-slate-400">{t('fit.sets', 'Sets')}</span>
                              <input type="number" min={1} max={20} value={item.sets} onChange={(e) => p.onUpdateExercise(dayKey, idx, 'sets', Number(e.target.value))} className="w-full px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-bold text-center" />
                            </div>
                            <div className="sm:col-span-2 flex items-center gap-1">
                              <span className="text-[13px] text-slate-400">{t('fit.reps', 'Reps')}</span>
                              <input type="text" value={item.reps} onChange={(e) => p.onUpdateExercise(dayKey, idx, 'reps', e.target.value)} placeholder="8-12" className="w-full px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-bold text-center" />
                            </div>
                            <div className="sm:col-span-2 flex items-center gap-1">
                              <span className="text-[13px] text-slate-400">Kg</span>
                              <input type="number" value={item.target_weight_kg || 0} onChange={(e) => p.onUpdateExercise(dayKey, idx, 'target_weight_kg', Number(e.target.value))} className="w-full px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-bold text-center" />
                            </div>
                            <div className="sm:col-span-1">
                              <input type="number" value={item.rest_seconds || 60} onChange={(e) => p.onUpdateExercise(dayKey, idx, 'rest_seconds', Number(e.target.value))} title={t('fit.rest_seconds', 'Rest seconds')} className="w-full px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-[13px] font-bold text-center" />
                            </div>
                            <div className="sm:col-span-1 text-right">
                              <button type="button" onClick={() => p.onRemoveExercise(dayKey, idx)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.trainer_instructions_safety_notes_for', 'Trainer Instructions & Safety Notes for Member')}</label>
          <textarea value={p.planNotes} onChange={(e) => p.setPlanNotes(e.target.value)} rows={2} placeholder={t('fit.e_g_warm_up_5', 'e.g. Warm up 5 mins before lifting.')} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium focus:border-ak-red" />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-ak-line">
          <button type="button" onClick={p.onClose} className="px-4 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer">{t('fit.cancel', 'Cancel')}</button>
          <button type="button" onClick={() => p.onSavePlan(true)} disabled={p.savingPlan} className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-ak-sunken hover:bg-slate-300 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
            {t('fit.save_as_draft', 'Save as Draft')}
          </button>
          <button type="button" onClick={() => p.onSavePlan(false)} disabled={p.savingPlan} className="px-6 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-extrabold shadow-[var(--ak-shadow-card)] cursor-pointer flex items-center gap-2">
            {p.savingPlan ? 'Saving...' : 'Publish Active Plan'}
          </button>
        </div>
      </div>
    </div>
  );
};
