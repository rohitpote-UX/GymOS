import { useTranslation } from 'react-i18next';
import React from 'react';
import { Clock, Plus, Sparkles, Trash2, Utensils, X } from 'lucide-react';
import type { MealSlot, MealSlotItem, MemberOption } from './types';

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
  planDietaryPref: 'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian';
  setPlanDietaryPref: (v: 'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian') => void;
  planAllergies: string;
  setPlanAllergies: (v: string) => void;
  planPreferences: string;
  setPlanPreferences: (v: string) => void;
  mealSlots: MealSlot[];
  setMealSlots: (v: MealSlot[]) => void;
  macroTotals: { calories: number; protein: number; carbs: number; fat: number };
  planNotes: string;
  setPlanNotes: (v: string) => void;
  savingPlan: boolean;
  onOpenTemplates: () => void;
  onAddSlot: () => void;
  onRemoveSlot: (idx: number) => void;
  onAddItem: (slotIdx: number) => void;
  onRemoveItem: (slotIdx: number, itemIdx: number) => void;
  onUpdateItem: (slotIdx: number, itemIdx: number, field: keyof MealSlotItem, value: any) => void;
  onSavePlan: (asDraft: boolean) => void;
}

export const DietBuilderModal: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  if (!p.open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line rounded-[1.25rem] w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-[var(--ak-shadow-card)] p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-ak-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500"><Utensils className="w-5 h-5" /></div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {p.editingPlanId ? 'Edit Diet & Nutrition Plan' : 'Build Personalized Diet Plan'}
              </h2>
              <p className="text-xs text-slate-400">{t('fit.assign_meal_slots_select_indian', 'Assign meal slots, select Indian food items, and auto-calculate macros.')}</p>
            </div>
          </div>
          <button onClick={p.onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t('fit.save_time_load_starting_template', 'Save time: Load starting template (High-Protein Gain, Veg Fat Loss)')}</span>
          </div>
          <button onClick={p.onOpenTemplates} className="px-3 py-1.5 rounded-xl bg-ak-surface border border-ak-line text-ak-ink font-bold hover:bg-ak-sunken cursor-pointer shrink-0">
            {t('fit.load_from_template', 'Load From Template')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.assigned_member', 'Assigned Member *')}</label>
            <select value={p.selectedMemberId} onChange={(e) => p.setSelectedMemberId(e.target.value ? Number(e.target.value) : '')} disabled={!!p.editingPlanId} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium">
              <option value="">{t('fit.select_member', 'Select Member...')}</option>
              {p.members.map((m) => <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.member_code})</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.plan_title', 'Plan Title *')}</label>
            <input type="text" value={p.planTitle} onChange={(e) => p.setPlanTitle(e.target.value)} placeholder={t('fit.e_g_2_200_calorie', 'e.g. 2,200 Calorie Lean Muscle Diet')} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.dietary_preference', 'Dietary Preference *')}</label>
            <select value={p.planDietaryPref} onChange={(e) => p.setPlanDietaryPref(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium">
              <option value="vegetarian">{t('fit.vegetarian', 'Vegetarian')}</option>
              <option value="non_vegetarian">{t('fit.non_vegetarian', 'Non-Vegetarian')}</option>
              <option value="vegan">{t('fit.vegan', 'Vegan')}</option>
              <option value="eggetarian">{t('fit.eggetarian', 'Eggetarian')}</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.food_allergies', 'Food Allergies')}</label>
            <input type="text" value={p.planAllergies} onChange={(e) => p.setPlanAllergies(e.target.value)} placeholder={t('fit.e_g_lactose_intolerant', 'e.g. Lactose intolerant')} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.food_preferences_dislikes', 'Food Preferences / Dislikes')}</label>
            <input type="text" value={p.planPreferences} onChange={(e) => p.setPlanPreferences(e.target.value)} placeholder={t('fit.e_g_prefers_roti_over', 'e.g. Prefers roti over rice')} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.primary_goal', 'Primary Goal')}</label>
            <select value={p.planGoal} onChange={(e) => p.setPlanGoal(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium">
              <option value="muscle_gain">{t('fit.muscle_gain_hypertrophy', 'Muscle Gain (Hypertrophy)')}</option>
              <option value="fat_loss">{t('fit.fat_loss_calorie_deficit', 'Fat Loss / Calorie Deficit')}</option>
              <option value="body_recomposition">{t('fit.body_recomposition', 'Body Recomposition')}</option>
              <option value="maintenance">{t('fit.maintenance_health', 'Maintenance & Health')}</option>
            </select>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">{t('fit.calculated_daily_totals_from_foods', 'Calculated Daily Totals From Foods Below')}</span>
            <span className="text-xs text-slate-500 font-medium">{t('fit.auto_sums_as_you_add', 'Auto-sums as you add foods')}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk"><span className="text-[13px] text-slate-400 block font-bold">{t('fit.calories', 'Calories')}</span><span className="text-sm font-extrabold text-amber-500 tabular-nums">{p.macroTotals.calories} kcal</span></div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk"><span className="text-[13px] text-slate-400 block font-bold">{t('fit.protein', 'Protein')}</span><span className="text-sm font-extrabold text-emerald-500 tabular-nums">{p.macroTotals.protein} g</span></div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk"><span className="text-[13px] text-slate-400 block font-bold">{t('fit.carbs', 'Carbs')}</span><span className="text-sm font-extrabold text-blue-500 tabular-nums">{p.macroTotals.carbs} g</span></div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-ak-chalk"><span className="text-[13px] text-slate-400 block font-bold">{t('fit.fats', 'Fats')}</span><span className="text-sm font-extrabold text-rose-500 tabular-nums">{p.macroTotals.fat} g</span></div>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-ak-line">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><Utensils className="w-4 h-4 text-emerald-500" /><span>{t('fit.daily_meal_slots_portions', 'Daily Meal Slots & Portions')}</span></h3>
            <button type="button" onClick={p.onAddSlot} className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-ak-sunken hover:bg-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /><span>{t('fit.add_meal_slot', '+ Add Meal Slot')}</span>
            </button>
          </div>
          <div className="space-y-4">
            {p.mealSlots.map((slot, sIdx) => (
              <div key={sIdx} className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-200/80 dark:border-ak-line">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <input type="text" value={slot.slot_name} onChange={(e) => { const u = [...p.mealSlots]; u[sIdx].slot_name = e.target.value; p.setMealSlots(u); }} className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-300 dark:border-ak-line text-xs font-bold" />
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-ak-chalk border border-slate-300 dark:border-ak-line shrink-0">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input type="text" value={slot.time_hint} onChange={(e) => { const u = [...p.mealSlots]; u[sIdx].time_hint = e.target.value; p.setMealSlots(u); }} className="w-18 bg-transparent text-xs tabular-nums font-semibold text-center focus:outline-none" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => p.onAddItem(sIdx)} className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /><span>{t('fit.add_food', 'Add Food')}</span>
                    </button>
                    {p.mealSlots.length > 1 && (
                      <button type="button" onClick={() => p.onRemoveSlot(sIdx)} className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    )}
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  {(!slot.items || slot.items.length === 0) ? (
                    <p className="text-[13px] text-slate-400 italic">{t('fit.no_food_items_added_yet', 'No food items added yet to')} {slot.slot_name}.</p>
                  ) : (
                    slot.items.map((it, iIdx) => (
                      <div key={iIdx} className="p-3.5 rounded-2xl bg-white dark:bg-ak-surface border border-slate-200/90 dark:border-ak-line space-y-2.5">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input type="text" value={it.food_name} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'food_name', e.target.value)} placeholder={t('fit.food_item', 'Food item')} className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs font-bold" />
                          <div className="flex items-center gap-2">
                            <input type="text" value={it.quantity} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'quantity', e.target.value)} placeholder={t('fit.e_g_100g_2_pcs', 'e.g. 100g / 2 pcs')} className="w-36 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line text-xs" />
                            <button type="button" onClick={() => p.onRemoveItem(sIdx, iIdx)} className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input type="number" value={it.calories || ''} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'calories', Number(e.target.value))} placeholder="kcal" className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-bold" />
                          <input type="number" value={it.protein || ''} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'protein', Number(e.target.value))} placeholder={t('fit.protein_g', 'Protein g')} className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-bold" />
                          <input type="number" value={it.carbs || ''} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'carbs', Number(e.target.value))} placeholder={t('fit.carbs_g', 'Carbs g')} className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-bold" />
                          <input type="number" value={it.fat || ''} onChange={(e) => p.onUpdateItem(sIdx, iIdx, 'fat', Number(e.target.value))} placeholder={t('fit.fats_g', 'Fats g')} className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-bold" />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">{t('fit.nutritionist_guidelines_hydration_target', 'Nutritionist Guidelines & Hydration Target')}</label>
          <textarea value={p.planNotes} onChange={(e) => p.setPlanNotes(e.target.value)} rows={2} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line text-xs font-medium" />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-ak-line">
          <button type="button" onClick={p.onClose} className="px-4 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-ak-surface text-xs font-bold text-slate-600 cursor-pointer">{t('fit.cancel', 'Cancel')}</button>
          <button type="button" onClick={() => p.onSavePlan(true)} disabled={p.savingPlan} className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-ak-sunken hover:bg-slate-300 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">{t('fit.save_as_draft', 'Save as Draft')}</button>
          <button type="button" onClick={() => p.onSavePlan(false)} disabled={p.savingPlan} className="px-6 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-extrabold shadow-[var(--ak-shadow-card)] cursor-pointer">
            {p.savingPlan ? 'Publishing...' : 'Publish Active Diet Plan'}
          </button>
        </div>
      </div>
    </div>
  );
};
