import { useTranslation } from 'react-i18next';
import React from 'react';
import { Copy, Edit2, Eye, PauseCircle, PlayCircle, Plus, Utensils } from 'lucide-react';
import type { DietPlan } from './types';

interface Props {
  loading: boolean;
  filteredPlans: DietPlan[];
  onCreateNew: () => void;
  onDuplicate: (id: number) => void;
  onEdit: (plan: DietPlan) => void;
  onView: (plan: DietPlan) => void;
  onToggleStatus: (plan: DietPlan, status: string) => void;
}

export const DietPlansGrid: React.FC<Props> = ({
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
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium">{t('fit.loading_diet_nutrition_plans', 'Loading diet & nutrition plans...')}</p>
      </div>
    );
  }

  if (filteredPlans.length === 0) {
    return (
      <div className="p-12 text-center rounded-[1.25rem] bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
        <Utensils className="w-10 h-10 text-slate-400 mx-auto opacity-40" />
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">{t('fit.no_diet_plans_found', 'No Diet Plans Found')}</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {t('fit.design_personalized_nutrition_routines_f', 'Design personalized nutrition routines for your members or start from our ready-made diet templates.')}
        </p>
        <button onClick={onCreateNew} className="px-4 py-2 rounded-xl bg-ak-red-solid text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" />
          <span>{t('fit.create_first_diet_plan', 'Create First Diet Plan')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {filteredPlans.map((plan) => {
        const mealsCount = plan.meals ? plan.meals.length : 0;
        return (
          <div key={plan.id} className="rounded-[1.25rem] bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line p-5 shadow-sm hover:border-emerald-500/40 transition-all flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[13px] font-extrabold px-2 py-0.5 rounded-full ${
                        plan.status === 'active'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {plan.status}
                    </span>
                    <span className="text-[13px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      v{plan.version}
                    </span>
                    <span
                      className={`text-[13px] font-bold capitalize px-2 py-0.5 rounded-full ${
                        plan.dietary_preference === 'vegetarian'
                          ? 'bg-green-500/10 text-green-600 border border-green-500/20'
                          : plan.dietary_preference === 'non_vegetarian'
                          ? 'bg-red-500/10 text-red-600 border border-red-500/20'
                          : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                      }`}
                    >
                      {plan.dietary_preference.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-2 leading-snug">{plan.title}</h3>
                  <p className="text-[13px] font-medium text-slate-500 dark:text-ak-muted capitalize">
                    {t('fit.goal', 'Goal:')} {plan.goal.replace('_', ' ')}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button onClick={() => onDuplicate(plan.id)} title={t('fit.duplicate_plan', 'Duplicate plan')} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-ak-sunken text-slate-400 cursor-pointer">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => onEdit(plan)} title={t('fit.edit_plan', 'Edit Plan')} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-ak-sunken text-slate-400 cursor-pointer">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                    {plan.member?.first_name?.charAt(0) || 'M'}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {plan.member?.first_name} {plan.member?.last_name}
                    </span>
                    <span className="text-[13px] text-slate-400 font-mono">{plan.member?.member_code}</span>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{mealsCount} {t('fit.meals_day', 'Meals / Day')}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                <div className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.calories', 'Calories')}</span>
                  <span className="text-xs font-extrabold text-amber-500 mt-0.5 block tabular-nums">{plan.target_calories}</span>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.protein', 'Protein')}</span>
                  <span className="text-xs font-extrabold text-emerald-500 mt-0.5 block tabular-nums">{plan.target_protein_g}g</span>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.carbs', 'Carbs')}</span>
                  <span className="text-xs font-extrabold text-blue-500 mt-0.5 block tabular-nums">{plan.target_carbs_g}g</span>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line">
                  <span className="text-[13px] text-slate-400 block font-semibold">{t('fit.fats', 'Fats')}</span>
                  <span className="text-xs font-extrabold text-rose-500 mt-0.5 block tabular-nums">{plan.target_fat_g}g</span>
                </div>
              </div>

              {plan.food_allergies && (
                <div className="text-[13px] text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-lg">
                  <strong>{t('fit.allergies', 'Allergies:')}</strong> {plan.food_allergies}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-ak-line flex items-center justify-between gap-2">
              <button onClick={() => onView(plan)} className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-500 flex items-center gap-1 cursor-pointer">
                <Eye className="w-3.5 h-3.5" />
                <span>{t('fit.view_meals_foods', 'View Meals & Foods')}</span>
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
