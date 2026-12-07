import { useTranslation } from 'react-i18next';
import React from 'react';
import { Copy, Dumbbell, Edit2, Eye, PauseCircle, PlayCircle, Plus } from 'lucide-react';
import { DAYS_OF_WEEK, type WorkoutPlan } from './types';

interface Props {
  loading: boolean;
  filteredPlans: WorkoutPlan[];
  onCreateNew: () => void;
  onDuplicate: (id: number) => void;
  onEdit: (plan: WorkoutPlan) => void;
  onView: (plan: WorkoutPlan) => void;
  onToggleStatus: (plan: WorkoutPlan, status: string) => void;
}

export const WorkoutPlansGrid: React.FC<Props> = ({
  loading,
  filteredPlans,
  onCreateNew,
  onDuplicate,
  onEdit,
  onView,
  onToggleStatus,
}) => {
  const { t } = useTranslation();
  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-ak-red border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium">{t('fit.loading_workout_routines', 'Loading workout routines...')}</p>
      </div>
    );
  }

  if (filteredPlans.length === 0) {
    return (
      <div className="p-12 text-center rounded-[1.25rem] bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
        <Dumbbell className="w-10 h-10 text-slate-400 mx-auto opacity-40" />
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">{t('fit.no_workout_plans_found', 'No Workout Plans Found')}</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {t('fit.create_a_custom_routine_for', 'Create a custom routine for any gym member or start from our ready-made templates in 1 click.')}
        </p>
        <button onClick={onCreateNew} className="px-4 py-2 rounded-xl bg-ak-red-solid text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" />
          <span>{t('fit.create_first_plan', 'Create First Plan')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {filteredPlans.map((plan) => {
        const exercisesCount = Object.values(plan.schedule || {}).reduce(
          (acc, d) => acc + (d.exercises ? d.exercises.length : 0),
          0
        );

        return (
          <div key={plan.id} className="rounded-[1.25rem] bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line p-5 shadow-sm hover:border-ak-red/40 transition-all flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[13px] font-extrabold px-2 py-0.5 rounded-full ${
                        plan.status === 'active'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                          : plan.status === 'draft'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {plan.status}
                    </span>
                    <span className="text-[13px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      v{plan.version}
                    </span>
                    <span className="text-[13px] font-bold capitalize px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20">
                      {plan.difficulty}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-2 leading-snug">{plan.title}</h3>
                  <p className="text-[13px] font-medium text-slate-500 dark:text-ak-muted capitalize">
                    {t('fit.goal', 'Goal:')} {plan.goal.replace('_', ' ')}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button onClick={() => onDuplicate(plan.id)} title={t('fit.duplicate_as_draft', 'Duplicate as draft')} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-ak-sunken text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => onEdit(plan)} title={t('fit.edit_plan', 'Edit Plan')} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-ak-sunken text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-300">
                    {plan.member?.first_name?.charAt(0) || 'M'}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {plan.member?.first_name} {plan.member?.last_name}
                    </span>
                    <span className="text-[13px] text-slate-400 font-mono">
                      {plan.member?.member_code} • {plan.member?.phone}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.weekly_frequency', 'Weekly Frequency')}</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{plan.days_per_week} {t('fit.days_week_2', 'Days / Week')}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.total_exercises', 'Total Exercises')}</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">{exercisesCount} {t('fit.prescribed', 'Prescribed')}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {DAYS_OF_WEEK.map((d) => {
                  const dayData = plan.schedule?.[d];
                  const isRest = dayData?.is_rest_day ?? true;
                  const hasItems = (dayData?.exercises?.length || 0) > 0;
                  return (
                    <span
                      key={d}
                      className={`text-[13px] font-bold px-1.5 py-0.5 rounded-md ${
                        !isRest && hasItems ? 'bg-red-500/15 text-ak-red' : 'bg-slate-200 dark:bg-ak-sunken text-slate-400'
                      }`}
                    >
                      {d.slice(0, 3)}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-ak-line flex items-center justify-between gap-2">
              <button onClick={() => onView(plan)} className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-ak-red flex items-center gap-1 cursor-pointer">
                <Eye className="w-3.5 h-3.5" />
                <span>{t('fit.view_schedule', 'View Schedule')}</span>
              </button>
              <div className="flex items-center gap-1">
                {plan.status === 'active' ? (
                  <button onClick={() => onToggleStatus(plan, 'paused')} className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[13px] font-bold flex items-center gap-1 cursor-pointer">
                    <PauseCircle className="w-3 h-3" />
                    <span>{t('fit.pause', 'Pause')}</span>
                  </button>
                ) : (
                  <button onClick={() => onToggleStatus(plan, 'active')} className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[13px] font-bold flex items-center gap-1 cursor-pointer">
                    <PlayCircle className="w-3 h-3" />
                    <span>{t('fit.activate', 'Activate')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
