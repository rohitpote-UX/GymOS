import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Apple, Flame, Layers, PieChart, Plus, RefreshCw, Salad, Search, Utensils } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { DietBuilderModal } from './DietBuilderModal';
import { DietModals } from './DietModals';
import { DietPlansGrid } from './DietPlansGrid';
import {
  DEFAULT_SLOTS,
  type DietPlan,
  type DietTemplateItem,
  type FoodItem,
  type MealSlot,
  type MealSlotItem,
  type MemberOption,
} from './types';

export default function DietPlansPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [plans, setPlans] = useState<DietPlan[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [templates, setTemplates] = useState<DietTemplateItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [preferenceFilter, setPreferenceFilter] = useState('all');

  const [builderOpen, setBuilderOpen] = useState(false);
  const [foodDbOpen, setFoodDbOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [viewPlan, setViewPlan] = useState<DietPlan | null>(null);

  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [planTitle, setPlanTitle] = useState('');
  const [planGoal, setPlanGoal] = useState('muscle_gain');
  const [planDietaryPref, setPlanDietaryPref] = useState<'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian'>('vegetarian');
  const [planAllergies, setPlanAllergies] = useState('');
  const [planPreferences, setPlanPreferences] = useState('');
  const [targetCalories, setTargetCalories] = useState<number | ''>('');
  const [targetProtein, setTargetProtein] = useState<number | ''>('');
  const [targetCarbs, setTargetCarbs] = useState<number | ''>('');
  const [targetFat, setTargetFat] = useState<number | ''>('');
  const [planStartDate, setPlanStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [planEndDate, setPlanEndDate] = useState(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [planNotes, setPlanNotes] = useState('');
  const [mealSlots, setMealSlots] = useState<MealSlot[]>(DEFAULT_SLOTS);
  const [savingPlan, setSavingPlan] = useState(false);

  const [foodSearchQuery, setFoodSearchQuery] = useState('');
  const [foodDietaryFilter, setFoodDietaryFilter] = useState('all');
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodServing, setNewFoodServing] = useState('100g');
  const [newFoodCalories, setNewFoodCalories] = useState(150);
  const [newFoodProtein, setNewFoodProtein] = useState(10);
  const [newFoodPref, setNewFoodPref] = useState('vegetarian');
  const [creatingFood, setCreatingFood] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [plansRes, foodsRes, tmplRes, memRes] = await Promise.all([
        api.get('/diet-plans'),
        api.get('/foods'),
        api.get('/diet-templates'),
        api.get('/members?per_page=100').catch(() => ({ data: { data: [] } })),
      ]);
      setPlans(Array.isArray(plansRes.data?.data) ? plansRes.data.data : Array.isArray(plansRes.data) ? plansRes.data : []);
      setFoods(Array.isArray(foodsRes.data?.foods) ? foodsRes.data.foods : Array.isArray(foodsRes.data?.data) ? foodsRes.data.data : Array.isArray(foodsRes.data) ? foodsRes.data : []);
      setTemplates(Array.isArray(tmplRes.data?.templates) ? tmplRes.data.templates : Array.isArray(tmplRes.data?.data) ? tmplRes.data.data : Array.isArray(tmplRes.data) ? tmplRes.data : []);
      setMembers(Array.isArray(memRes.data?.data) ? memRes.data.data : Array.isArray(memRes.data) ? memRes.data : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const tid = Number(searchParams.get('template_id'));
    const mid = Number(searchParams.get('member_id'));
    if (tid && templates.length > 0 && !builderOpen) {
      const tmpl = templates.find((t) => t.id === tid);
      if (tmpl) {
        openNewPlanBuilder(tmpl);
        if (mid) setSelectedMemberId(mid);
      }
      // Open once: drop the link params so a later reload of templates does not reopen the builder.
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, templates]);

  const macroTotals = React.useMemo(() => {
    let calories = 0, protein = 0, carbs = 0, fat = 0;
    mealSlots.forEach((slot) => {
      (slot.items || []).forEach((it) => {
        calories += Number(it.calories) || 0;
        protein += Number(it.protein) || 0;
        carbs += Number(it.carbs) || 0;
        fat += Number(it.fat) || 0;
      });
    });
    return { calories: Math.round(calories), protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };
  }, [mealSlots]);

  const openNewPlanBuilder = (template?: DietTemplateItem) => {
    setEditingPlanId(null);
    setSelectedMemberId('');
    if (template) {
      setPlanTitle(template.title);
      setPlanGoal(template.goal);
      setPlanDietaryPref(template.dietary_preference as any);
      setTargetCalories(template.target_calories);
      setTargetProtein(template.target_protein_g);
      setTargetCarbs(template.target_carbs_g);
      setTargetFat(template.target_fat_g);
      setMealSlots(template.meals || DEFAULT_SLOTS);
    } else {
      setPlanTitle('Custom Balanced Nutrition Plan');
      setPlanGoal('muscle_gain');
      setPlanDietaryPref('vegetarian');
      setTargetCalories('');
      setTargetProtein('');
      setTargetCarbs('');
      setTargetFat('');
      setMealSlots(DEFAULT_SLOTS);
    }
    setPlanAllergies('');
    setPlanPreferences('');
    setPlanNotes('');
    setBuilderOpen(true);
  };

  const openEditPlan = (plan: DietPlan) => {
    setEditingPlanId(plan.id);
    setSelectedMemberId(plan.member_id);
    setPlanTitle(plan.title);
    setPlanGoal(plan.goal);
    setPlanDietaryPref(plan.dietary_preference);
    setPlanAllergies(plan.food_allergies || '');
    setPlanPreferences(plan.food_preferences || '');
    setTargetCalories(plan.target_calories);
    setTargetProtein(plan.target_protein_g);
    setTargetCarbs(plan.target_carbs_g);
    setTargetFat(plan.target_fat_g);
    setMealSlots(plan.meals || DEFAULT_SLOTS);
    setPlanStartDate(plan.start_date || new Date().toISOString().split('T')[0]);
    setPlanEndDate(plan.end_date || '');
    setPlanNotes(plan.notes || '');
    setBuilderOpen(true);
  };

  const handleDuplicatePlan = async (id: number) => {
    try {
      const res = await api.post(`/diet-plans/${id}/duplicate`);
      toast.success(res.data.message || 'Diet plan duplicated as draft');
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleToggleStatus = async (plan: DietPlan, newStatus: string) => {
    try {
      await api.patch(`/diet-plans/${plan.id}/status`, { status: newStatus });
      toast.success(`Diet plan marked as ${newStatus}`);
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSavePlan = async (asDraft = false) => {
    if (!selectedMemberId) {
      toast.error('Please select a member for this diet plan.');
      return;
    }
    if (!planTitle.trim()) {
      toast.error('Please provide a diet plan title.');
      return;
    }
    try {
      setSavingPlan(true);
      const payload = {
        member_id: Number(selectedMemberId),
        title: planTitle,
        goal: planGoal,
        dietary_preference: planDietaryPref,
        food_allergies: planAllergies,
        food_preferences: planPreferences,
        target_calories: targetCalories ? Number(targetCalories) : macroTotals.calories,
        target_protein_g: targetProtein ? Number(targetProtein) : macroTotals.protein,
        target_carbs_g: targetCarbs ? Number(targetCarbs) : macroTotals.carbs,
        target_fat_g: targetFat ? Number(targetFat) : macroTotals.fat,
        meals: mealSlots,
        start_date: planStartDate,
        end_date: planEndDate,
        notes: planNotes,
        status: asDraft ? 'draft' : 'active',
      };
      if (editingPlanId) {
        await api.put(`/diet-plans/${editingPlanId}`, payload);
        toast.success('Diet plan updated!');
      } else {
        await api.post('/diet-plans', payload);
        toast.success('Diet plan successfully assigned to member!');
      }
      setBuilderOpen(false);
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    try {
      setCreatingFood(true);
      const res = await api.post('/foods', {
        name: newFoodName,
        serving_size: newFoodServing,
        calories: Number(newFoodCalories),
        protein_g: Number(newFoodProtein),
        carbs_g: 15,
        fat_g: 5,
        dietary_preference: newFoodPref,
      });
      toast.success(`Food '${newFoodName}' added to database!`);
      setNewFoodName('');
      setFoods((prev) => [res.data.food, ...prev]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingFood(false);
    }
  };

  const filteredPlans = plans.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.member_code?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesPref = preferenceFilter === 'all' || p.dietary_preference === preferenceFilter;
    return matchesSearch && matchesStatus && matchesPref;
  });

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-ak-line">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><Utensils className="w-6 h-6" /></div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">{t('fit.diet_nutrition_plans', 'Diet & Nutrition Plans')}</h1>
            <p className="text-xs md:text-sm text-slate-500 dark:text-ak-muted mt-0.5">{t('fit.personalized_dietary_programming_indian_', 'Personalized dietary programming, Indian food macro library, and meal slot trackers')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setFoodDbOpen(true)} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-ak-surface text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 border border-slate-300 dark:border-ak-line cursor-pointer">
            <Salad className="w-4 h-4 text-emerald-500" /><span>{t('fit.food_database', 'Food Database (')}{foods.length})</span>
          </button>
          <button onClick={() => setTemplatesOpen(true)} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-ak-surface text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 border border-slate-300 dark:border-ak-line cursor-pointer">
            <Layers className="w-4 h-4 text-amber-500" /><span>{t('fit.templates', 'Templates (')}{(Array.isArray(templates) ? templates : []).length})</span>
          </button>
          <button onClick={() => openNewPlanBuilder()} className="px-5 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-extrabold flex items-center gap-2 shadow-[var(--ak-shadow-card)] cursor-pointer">
            <Plus className="w-4 h-4" /><span>{t('fit.create_diet_plan', '+ Create Diet Plan')}</span>
          </button>
        </div>
      </div>

      {error && <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.active_diet_plans', 'Active Diet Plans')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{plans.filter((p) => p.status === 'active').length}</span><Utensils className="w-5 h-5 text-emerald-500" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.avg_daily_calories', 'Avg Daily Calories')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{plans.length > 0 ? Math.round(plans.reduce((a, p) => a + (p.target_calories || 0), 0) / plans.length) : 2100} <span className="text-xs font-normal text-slate-400">kcal</span></span><Flame className="w-5 h-5 text-amber-500" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.indian_foods_library', 'Indian Foods Library')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{foods.length}</span><Apple className="w-5 h-5 text-rose-500" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.dietary_split', 'Dietary Split')}</span><div className="flex items-center justify-between mt-2"><span className="text-xs font-bold text-slate-700 dark:text-slate-300">{plans.filter((p) => p.dietary_preference === 'vegetarian').length} {t('fit.veg_2', 'Veg •')} {plans.filter((p) => p.dietary_preference === 'non_vegetarian').length} {t('fit.non_veg', 'Non-Veg')}</span><PieChart className="w-5 h-5 text-blue-500" /></div></div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96"><Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t('fit.search_member_diet_plan_title', 'Search member, diet plan title...')} className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs" /></div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium cursor-pointer"><option value="all">{t('fit.all_statuses', 'All Statuses')}</option><option value="active">{t('fit.active_plans', 'Active Plans')}</option><option value="draft">{t('fit.drafts', 'Drafts')}</option><option value="paused">{t('fit.paused', 'Paused')}</option><option value="archived">{t('fit.archived', 'Archived')}</option></select>
          <select value={preferenceFilter} onChange={(e) => setPreferenceFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium cursor-pointer"><option value="all">{t('fit.all_food_types', 'All Food Types')}</option><option value="vegetarian">{t('fit.vegetarian', 'Vegetarian')}</option><option value="non_vegetarian">{t('fit.non_vegetarian', 'Non-Vegetarian')}</option><option value="vegan">{t('fit.vegan', 'Vegan')}</option><option value="eggetarian">{t('fit.eggetarian', 'Eggetarian')}</option></select>
          <button onClick={fetchData} className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-slate-500 cursor-pointer"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      <DietPlansGrid loading={loading} filteredPlans={filteredPlans} onCreateNew={() => openNewPlanBuilder()} onDuplicate={handleDuplicatePlan} onEdit={openEditPlan} onView={setViewPlan} onToggleStatus={handleToggleStatus} />

      <DietBuilderModal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        editingPlanId={editingPlanId}
        members={members}
        selectedMemberId={selectedMemberId}
        setSelectedMemberId={setSelectedMemberId}
        planTitle={planTitle}
        setPlanTitle={setPlanTitle}
        planGoal={planGoal}
        setPlanGoal={setPlanGoal}
        planDietaryPref={planDietaryPref}
        setPlanDietaryPref={setPlanDietaryPref}
        planAllergies={planAllergies}
        setPlanAllergies={setPlanAllergies}
        planPreferences={planPreferences}
        setPlanPreferences={setPlanPreferences}
        mealSlots={mealSlots}
        setMealSlots={setMealSlots}
        macroTotals={macroTotals}
        planNotes={planNotes}
        setPlanNotes={setPlanNotes}
        savingPlan={savingPlan}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onAddSlot={() => setMealSlots([...mealSlots, { slot_name: 'Post-Workout Snack', time_hint: '07:30 PM', items: [] }])}
        onRemoveSlot={(idx) => { const u = [...mealSlots]; u.splice(idx, 1); setMealSlots(u); }}
        onAddItem={(sIdx) => { const u = [...mealSlots]; u[sIdx].items.push({ food_name: 'Brown Rice + Dal', quantity: '150g', calories: 250, protein: 10, carbs: 45, fat: 4 }); setMealSlots(u); }}
        onRemoveItem={(sIdx, iIdx) => { const u = [...mealSlots]; u[sIdx].items.splice(iIdx, 1); setMealSlots(u); }}
        onUpdateItem={(sIdx, iIdx, field: keyof MealSlotItem, val: any) => { const u = [...mealSlots]; u[sIdx].items[iIdx] = { ...u[sIdx].items[iIdx], [field]: val }; setMealSlots(u); }}
        onSavePlan={handleSavePlan}
      />

      <DietModals
        foodDbOpen={foodDbOpen}
        setFoodDbOpen={setFoodDbOpen}
        foods={foods}
        foodSearchQuery={foodSearchQuery}
        setFoodSearchQuery={setFoodSearchQuery}
        foodDietaryFilter={foodDietaryFilter}
        setFoodDietaryFilter={setFoodDietaryFilter}
        newFoodName={newFoodName}
        setNewFoodName={setNewFoodName}
        newFoodServing={newFoodServing}
        setNewFoodServing={setNewFoodServing}
        newFoodCalories={newFoodCalories}
        setNewFoodCalories={setNewFoodCalories}
        newFoodProtein={newFoodProtein}
        setNewFoodProtein={setNewFoodProtein}
        newFoodPref={newFoodPref}
        setNewFoodPref={setNewFoodPref}
        creatingFood={creatingFood}
        onCreateCustomFood={handleCreateCustomFood}
        templatesOpen={templatesOpen}
        setTemplatesOpen={setTemplatesOpen}
        templates={templates}
        onUseTemplate={(tmpl) => { setTemplatesOpen(false); openNewPlanBuilder(tmpl); }}
        viewPlan={viewPlan}
        setViewPlan={setViewPlan}
      />
    </div>
  );
}
