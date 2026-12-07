import { useTranslation } from 'react-i18next';
import React from 'react';
import { Plus, Salad, Search, Sparkles, X } from 'lucide-react';
import type { DietPlan, DietTemplateItem, FoodItem } from './types';

interface Props {
  foodDbOpen: boolean;
  setFoodDbOpen: (v: boolean) => void;
  foods: FoodItem[];
  foodSearchQuery: string;
  setFoodSearchQuery: (v: string) => void;
  foodDietaryFilter: string;
  setFoodDietaryFilter: (v: string) => void;
  newFoodName: string;
  setNewFoodName: (v: string) => void;
  newFoodServing: string;
  setNewFoodServing: (v: string) => void;
  newFoodCalories: number;
  setNewFoodCalories: (v: number) => void;
  newFoodProtein: number;
  setNewFoodProtein: (v: number) => void;
  newFoodPref: string;
  setNewFoodPref: (v: string) => void;
  creatingFood: boolean;
  onCreateCustomFood: (e: React.FormEvent) => void;

  templatesOpen: boolean;
  setTemplatesOpen: (v: boolean) => void;
  templates: DietTemplateItem[];
  onUseTemplate: (tmpl: DietTemplateItem) => void;

  viewPlan: DietPlan | null;
  setViewPlan: (v: DietPlan | null) => void;
}

export const DietModals: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  return (
    <>
      {p.foodDbOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500"><Salad className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('fit.indian_food_nutrition_database', 'Indian Food & Nutrition Database')}</h2>
                  <p className="text-xs text-slate-400">{t('fit.pre_calibrated_calories_protein_carbs', 'Pre-calibrated calories, protein, carbs and fats for Indian diet staples')}</p>
                </div>
              </div>
              <button onClick={() => p.setFoodDbOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={p.onCreateCustomFood} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t('fit.add_custom_food_to_database', 'Add Custom Food to Database')}</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                <input type="text" value={p.newFoodName} onChange={(e) => p.setNewFoodName(e.target.value)} placeholder={t('fit.food_name', 'Food name')} required className="sm:col-span-2 px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-semibold" />
                <input type="text" value={p.newFoodServing} onChange={(e) => p.setNewFoodServing(e.target.value)} placeholder={t('fit.serving_size', 'Serving size')} className="px-2 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs text-center" />
                <input type="number" value={p.newFoodCalories} onChange={(e) => p.setNewFoodCalories(Number(e.target.value))} placeholder={t('fit.cals', 'Cals')} className="px-2 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs text-center" />
                <input type="number" value={p.newFoodProtein} onChange={(e) => p.setNewFoodProtein(Number(e.target.value))} placeholder={t('fit.protein', 'Protein')} className="px-2 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs text-center" />
                <select value={p.newFoodPref} onChange={(e) => p.setNewFoodPref(e.target.value)} className="px-2 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs">
                  <option value="vegetarian">{t('fit.veg', 'Veg')}</option>
                  <option value="non_vegetarian">{t('fit.non_veg', 'Non-Veg')}</option>
                  <option value="vegan">{t('fit.vegan', 'Vegan')}</option>
                  <option value="eggetarian">{t('fit.egg', 'Egg')}</option>
                </select>
                <button type="submit" disabled={p.creatingFood} className="px-3 py-2 rounded-xl bg-ak-red-solid text-white text-xs font-bold hover:bg-ak-red-hover cursor-pointer">
                  {p.creatingFood ? 'Adding...' : '+ Add'}
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={p.foodSearchQuery} onChange={(e) => p.setFoodSearchQuery(e.target.value)} placeholder={t('fit.search_indian_foods_paneer_roti', 'Search Indian foods (Paneer, Roti, Chicken, Dal, Oats)...')} className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs" />
              </div>
              <select value={p.foodDietaryFilter} onChange={(e) => p.setFoodDietaryFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-medium">
                <option value="all">{t('fit.all_diets', 'All Diets')}</option>
                <option value="vegetarian">{t('fit.vegetarian', 'Vegetarian')}</option>
                <option value="non_vegetarian">{t('fit.non_vegetarian', 'Non-Vegetarian')}</option>
                <option value="vegan">{t('fit.vegan', 'Vegan')}</option>
                <option value="eggetarian">{t('fit.eggetarian', 'Eggetarian')}</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
              {p.foods
                .filter((f) => {
                  const matchesSearch =
                    f.name.toLowerCase().includes(p.foodSearchQuery.toLowerCase()) ||
                    (f.name_mr && f.name_mr.includes(p.foodSearchQuery)) ||
                    (f.name_hi && f.name_hi.includes(p.foodSearchQuery));
                  const matchesDiet = p.foodDietaryFilter === 'all' || f.dietary_preference === p.foodDietaryFilter;
                  return matchesSearch && matchesDiet;
                })
                .map((f) => (
                  <div key={f.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-1.5">
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">{f.name}</h4>
                        {(f.name_mr || f.name_hi) && <span className="text-[13px] text-slate-400 block">{f.name_mr || f.name_hi}</span>}
                      </div>
                      <span className="text-[13px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 shrink-0">{f.serving_size || '100g'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[13px] pt-1 border-t border-slate-200 dark:border-ak-line">
                      <span className="font-bold text-amber-500">{f.calories} {t('fit.cals_2', 'cals')}</span>
                      <span className="text-slate-500 text-[13px]">
                        P: <strong className="text-emerald-500">{f.protein_g}g</strong> • C: <strong className="text-blue-500">{f.carbs_g}g</strong> • F: <strong className="text-rose-500">{f.fat_g}g</strong>
                      </span>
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
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('fit.ready_made_diet_templates', 'Ready-Made Diet Templates')}</h2>
                  <p className="text-xs text-slate-400">{t('fit.scientifically_calculated_calorie_macro_', 'Scientifically calculated calorie & macro routines for Indian gym members')}</p>
                </div>
              </div>
              <button onClick={() => p.setTemplatesOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              {(Array.isArray(p.templates) ? p.templates : []).map((tmpl) => (
                <div key={tmpl.id} className="p-5 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{tmpl.title}</h4>
                      <span className="text-[13px] font-bold capitalize px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500">{tmpl.dietary_preference}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tmpl.description}</p>
                    <div className="flex items-center gap-3 text-xs tabular-nums pt-1 text-slate-600 dark:text-slate-300">
                      <span>{tmpl.target_calories} kcal</span>
                      <span>•</span>
                      <span>{t('fit.protein_2', 'Protein:')} {tmpl.target_protein_g}g</span>
                      <span>•</span>
                      <span>{t('fit.carbs_2', 'Carbs:')} {tmpl.target_carbs_g}g</span>
                      <span>•</span>
                      <span>{t('fit.fat', 'Fat:')} {tmpl.target_fat_g}g</span>
                    </div>
                  </div>
                  <button onClick={() => p.onUseTemplate(tmpl)} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" /><span>{t('fit.use_template', 'Use Template')}</span>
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20"><span className="text-[13px] font-bold text-amber-600 block">{t('fit.daily_energy', 'Daily Energy')}</span><span className="text-lg font-extrabold text-amber-600 tabular-nums">{p.viewPlan.target_calories} kcal</span></div>
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20"><span className="text-[13px] font-bold text-emerald-600 block">{t('fit.protein', 'Protein')}</span><span className="text-lg font-extrabold text-emerald-600 tabular-nums">{p.viewPlan.target_protein_g}g</span></div>
              <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20"><span className="text-[13px] font-bold text-blue-600 block">{t('fit.carbs', 'Carbs')}</span><span className="text-lg font-extrabold text-blue-600 tabular-nums">{p.viewPlan.target_carbs_g}g</span></div>
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20"><span className="text-[13px] font-bold text-rose-600 block">{t('fit.fats', 'Fats')}</span><span className="text-lg font-extrabold text-rose-600 tabular-nums">{p.viewPlan.target_fat_g}g</span></div>
            </div>
            <div className="space-y-4">
              {(p.viewPlan.meals || []).map((slot, i) => (
                <div key={i} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{slot.slot_name}</span>
                    <span className="text-[13px] tabular-nums text-slate-400">{slot.time_hint}</span>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {(slot.items || []).map((it, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block">{it.food_name}</span>
                          <span className="text-[13px] text-slate-400">{t('fit.portion', 'Portion:')} {it.quantity}</span>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="font-bold text-amber-500 block">{it.calories} {t('fit.cals_2', 'cals')}</span>
                          <span className="text-[13px] text-slate-400">P:{it.protein}g • C:{it.carbs}g • F:{it.fat}g</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
