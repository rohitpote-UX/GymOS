import { useTranslation } from 'react-i18next';
import React from 'react';
import { BookOpen, Plus, Search, Sparkles, X } from 'lucide-react';
import { DAYS_OF_WEEK, type ExerciseLibraryItem, type WorkoutPlan, type WorkoutTemplateItem } from './types';

interface Props {
  libraryOpen: boolean;
  setLibraryOpen: (v: boolean) => void;
  exercises: ExerciseLibraryItem[];
  libMuscleFilter: string;
  setLibMuscleFilter: (v: string) => void;
  libSearchQuery: string;
  setLibSearchQuery: (v: string) => void;
  newExName: string;
  setNewExName: (v: string) => void;
  newExMuscle: string;
  setNewExMuscle: (v: string) => void;
  newExEquipment: string;
  setNewExEquipment: (v: string) => void;
  creatingExercise: boolean;
  onCreateCustomExercise: (e: React.FormEvent) => void;

  templatesOpen: boolean;
  setTemplatesOpen: (v: boolean) => void;
  templates: WorkoutTemplateItem[];
  onUseTemplate: (tmpl: WorkoutTemplateItem) => void;

  viewPlan: WorkoutPlan | null;
  setViewPlan: (v: WorkoutPlan | null) => void;
}

export const WorkoutModals: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  return (
    <>
      {p.libraryOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500"><BookOpen className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('fit.centralized_exercise_library', 'Centralized Exercise Library')}</h2>
                  <p className="text-xs text-slate-400">{t('fit.comprehensive_muscle_grouped_library_wit', 'Comprehensive muscle-grouped library with instructions and safety cues')}</p>
                </div>
              </div>
              <button onClick={() => p.setLibraryOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={p.onCreateCustomExercise} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-ak-red" />
                <span>{t('fit.add_custom_exercise_to_gym', 'Add Custom Exercise to Gym Library')}</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input type="text" value={p.newExName} onChange={(e) => p.setNewExName(e.target.value)} placeholder={t('fit.exercise_name_e_g_landmine', 'Exercise name (e.g. Landmine Press)')} required className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-semibold" />
                <select value={p.newExMuscle} onChange={(e) => p.setNewExMuscle(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium">
                  <option value="Chest">{t('fit.chest', 'Chest')}</option>
                  <option value="Back">{t('fit.back', 'Back')}</option>
                  <option value="Shoulders">{t('fit.shoulders', 'Shoulders')}</option>
                  <option value="Biceps">{t('fit.biceps', 'Biceps')}</option>
                  <option value="Triceps">{t('fit.triceps', 'Triceps')}</option>
                  <option value="Legs">{t('fit.legs_quads', 'Legs / Quads')}</option>
                  <option value="Hamstrings">{t('fit.hamstrings_glutes', 'Hamstrings & Glutes')}</option>
                  <option value="Core">{t('fit.core_abs', 'Core / Abs')}</option>
                  <option value="Cardio">{t('fit.cardio_conditioning', 'Cardio / Conditioning')}</option>
                </select>
                <select value={p.newExEquipment} onChange={(e) => p.setNewExEquipment(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium">
                  <option value="Barbell">{t('fit.barbell', 'Barbell')}</option>
                  <option value="Dumbbell">{t('fit.dumbbell', 'Dumbbell')}</option>
                  <option value="Machine">{t('fit.machine', 'Machine')}</option>
                  <option value="Cable">{t('fit.cable', 'Cable')}</option>
                  <option value="Bodyweight">{t('fit.bodyweight', 'Bodyweight')}</option>
                  <option value="Kettlebell">{t('fit.kettlebell', 'Kettlebell')}</option>
                </select>
                <button type="submit" disabled={p.creatingExercise} className="px-4 py-2 rounded-xl bg-ak-red-solid text-white text-xs font-bold hover:bg-ak-red-hover cursor-pointer">
                  {p.creatingExercise ? 'Adding...' : '+ Add Exercise'}
                </button>
              </div>
            </form>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={p.libSearchQuery} onChange={(e) => p.setLibSearchQuery(e.target.value)} placeholder={t('fit.filter_exercises_by_name', 'Filter exercises by name...')} className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs" />
              </div>
              <select value={p.libMuscleFilter} onChange={(e) => p.setLibMuscleFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-medium">
                <option value="all">{t('fit.all_muscles', 'All Muscles')}</option>
                <option value="Chest">{t('fit.chest', 'Chest')}</option>
                <option value="Back">{t('fit.back', 'Back')}</option>
                <option value="Shoulders">{t('fit.shoulders', 'Shoulders')}</option>
                <option value="Biceps">{t('fit.biceps', 'Biceps')}</option>
                <option value="Triceps">{t('fit.triceps', 'Triceps')}</option>
                <option value="Legs">{t('fit.legs', 'Legs')}</option>
                <option value="Core">{t('fit.core', 'Core')}</option>
                <option value="Cardio">{t('fit.cardio', 'Cardio')}</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
              {p.exercises
                .filter((ex) => {
                  const matchesSearch =
                    ex.name.toLowerCase().includes(p.libSearchQuery.toLowerCase()) ||
                    (ex.name_mr && ex.name_mr.includes(p.libSearchQuery)) ||
                    (ex.name_hi && ex.name_hi.includes(p.libSearchQuery));
                  const matchesMuscle = p.libMuscleFilter === 'all' || ex.target_muscle === p.libMuscleFilter;
                  return matchesSearch && matchesMuscle;
                })
                .map((ex) => (
                  <div key={ex.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-2 hover:border-ak-red/40 transition-all">
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">{ex.name}</h4>
                        {(ex.name_mr || ex.name_hi) && <span className="text-[13px] text-slate-400 block mt-0.5 font-medium">{ex.name_mr || ex.name_hi}</span>}
                      </div>
                      <span className="text-[13px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 shrink-0">{ex.target_muscle}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[13px] text-slate-500 dark:text-ak-muted">
                      <span>{ex.equipment}</span>
                      <span>•</span>
                      <span className="capitalize">{ex.difficulty}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {p.templatesOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500"><Sparkles className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('fit.ready_made_workout_templates', 'Ready-Made Workout Templates')}</h2>
                  <p className="text-xs text-slate-400">{t('fit.scientifically_structured_routine_templa', 'Scientifically structured routine templates. Click "Use Template" to auto-populate the plan builder.')}</p>
                </div>
              </div>
              <button onClick={() => p.setTemplatesOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              {(Array.isArray(p.templates) ? p.templates : []).map((tmpl) => (
                <div key={tmpl.id} className="p-5 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{tmpl.title}</h4>
                      <span className="text-[13px] font-bold capitalize px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500">{tmpl.difficulty}</span>
                      <span className="text-[13px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{tmpl.days_per_week} {t('fit.days_week', 'Days/Week')}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tmpl.description}</p>
                  </div>
                  <button onClick={() => p.onUseTemplate(tmpl)} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('fit.use_template', 'Use Template')}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {p.viewPlan && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">{p.viewPlan.status} • v{p.viewPlan.version}</span>
                  <span className="text-xs text-slate-400">{t('fit.for', 'For')} {p.viewPlan.member?.first_name} {p.viewPlan.member?.last_name}</span>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">{p.viewPlan.title}</h2>
              </div>
              <button onClick={() => p.setViewPlan(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              {DAYS_OF_WEEK.map((d) => {
                const day = p.viewPlan?.schedule?.[d];
                if (!day) return null;
                return (
                  <div key={d} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{d} — {day.day_name}</span>
                      {day.is_rest_day && <span className="text-[13px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-ak-sunken text-slate-500">{t('fit.rest_day', 'Rest Day')}</span>}
                    </div>
                    {!day.is_rest_day && day.exercises && (
                      <div className="space-y-1.5 pt-1">
                        {day.exercises.map((item, i) => (
                          <div key={i} className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line flex items-center justify-between text-xs">
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white block">{item.name}</span>
                              {item.notes && <span className="text-[13px] text-slate-400 italic">"{item.notes}"</span>}
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-ak-red">{item.sets} {t('fit.sets_2', 'Sets ×')} {item.reps} {t('fit.reps', 'Reps')}</span>
                              {item.target_weight_kg && item.target_weight_kg > 0 && (
                                <span className="text-[13px] text-slate-400 block tabular-nums">{item.target_weight_kg} {t('fit.kg_rest', 'kg • Rest')} {item.rest_seconds || 60}s</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {p.viewPlan.notes && (
              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300">
                <strong>{t('fit.trainer_notes', 'Trainer Notes:')}</strong> {p.viewPlan.notes}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
