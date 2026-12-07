import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Dumbbell, Flame, History, Layers, Plus, RefreshCw, Search, Sparkles } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { WorkoutBuilderModal } from './WorkoutBuilderModal';
import { WorkoutModals } from './WorkoutModals';
import { WorkoutPlansGrid } from './WorkoutPlansGrid';
import {
  defaultWorkoutSchedule,
  type DaySchedule,
  type ExerciseItem,
  type ExerciseLibraryItem,
  type MemberOption,
  type WorkoutPlan,
  type WorkoutTemplateItem,
} from './types';

export default function WorkoutPlansPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [exercises, setExercises] = useState<ExerciseLibraryItem[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplateItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');

  const [builderOpen, setBuilderOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [viewPlan, setViewPlan] = useState<WorkoutPlan | null>(null);

  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [planTitle, setPlanTitle] = useState('');
  const [planGoal, setPlanGoal] = useState('muscle_hypertrophy');
  const [planDifficulty, setPlanDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [planDaysPerWeek, setPlanDaysPerWeek] = useState(4);
  const [planNotes, setPlanNotes] = useState('');
  const [planStartDate, setPlanStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [planEndDate, setPlanEndDate] = useState(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [planSchedule, setPlanSchedule] = useState<Record<string, DaySchedule>>(defaultWorkoutSchedule);
  const [savingPlan, setSavingPlan] = useState(false);

  const [libMuscleFilter, setLibMuscleFilter] = useState('all');
  const [libSearchQuery, setLibSearchQuery] = useState('');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Chest');
  const [newExEquipment, setNewExEquipment] = useState('Barbell');
  const [creatingExercise, setCreatingExercise] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [plansRes, exRes, tmplRes, memRes] = await Promise.all([
        api.get('/workout-plans'),
        api.get('/exercises'),
        api.get('/workout-templates'),
        api.get('/members?per_page=100').catch(() => ({ data: { data: [] } })),
      ]);
      setPlans(Array.isArray(plansRes.data?.data) ? plansRes.data.data : Array.isArray(plansRes.data) ? plansRes.data : []);
      setExercises(Array.isArray(exRes.data?.exercises) ? exRes.data.exercises : Array.isArray(exRes.data?.data) ? exRes.data.data : Array.isArray(exRes.data) ? exRes.data : []);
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

  const openNewPlanBuilder = (template?: WorkoutTemplateItem) => {
    setEditingPlanId(null);
    setSelectedMemberId('');
    if (template) {
      setPlanTitle(template.title);
      setPlanGoal(template.goal);
      setPlanDifficulty(template.difficulty as any);
      setPlanDaysPerWeek(template.days_per_week);
      setPlanSchedule(template.schedule || {});
    } else {
      setPlanTitle('Custom 4-Day Training Routine');
      setPlanGoal('muscle_hypertrophy');
      setPlanDifficulty('intermediate');
      setPlanDaysPerWeek(4);
      setPlanSchedule(defaultWorkoutSchedule());
    }
    setPlanNotes('');
    setBuilderOpen(true);
  };

  const openEditPlan = (plan: WorkoutPlan) => {
    setEditingPlanId(plan.id);
    setSelectedMemberId(plan.member_id);
    setPlanTitle(plan.title);
    setPlanGoal(plan.goal);
    setPlanDifficulty(plan.difficulty);
    setPlanDaysPerWeek(plan.days_per_week);
    setPlanNotes(plan.notes || '');
    setPlanStartDate(plan.start_date || new Date().toISOString().split('T')[0]);
    setPlanEndDate(plan.end_date || '');
    setPlanSchedule(plan.schedule || {});
    setBuilderOpen(true);
  };

  const handleDuplicatePlan = async (id: number) => {
    try {
      const res = await api.post(`/workout-plans/${id}/duplicate`);
      toast.success(res.data.message || 'Plan duplicated as draft');
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleToggleStatus = async (plan: WorkoutPlan, newStatus: string) => {
    try {
      await api.patch(`/workout-plans/${plan.id}/status`, { status: newStatus });
      toast.success(`Plan marked as ${newStatus}`);
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const addExerciseToDay = (dayKey: string) => {
    const day = planSchedule[dayKey] || { day_name: `${dayKey} Routine`, is_rest_day: false, exercises: [] };
    const newItem: ExerciseItem = {
      name: 'Barbell Bench Press',
      sets: 4,
      reps: '8-12',
      target_weight_kg: 50,
      rest_seconds: 90,
      notes: '',
    };
    setPlanSchedule({ ...planSchedule, [dayKey]: { ...day, is_rest_day: false, exercises: [...(day.exercises || []), newItem] } });
  };

  const removeExerciseFromDay = (dayKey: string, index: number) => {
    const day = planSchedule[dayKey];
    if (!day) return;
    const updated = [...day.exercises];
    updated.splice(index, 1);
    setPlanSchedule({ ...planSchedule, [dayKey]: { ...day, exercises: updated } });
  };

  const updateExerciseItem = (dayKey: string, index: number, field: keyof ExerciseItem, value: any) => {
    const day = planSchedule[dayKey];
    if (!day) return;
    const updated = [...day.exercises];
    updated[index] = { ...updated[index], [field]: value };
    setPlanSchedule({ ...planSchedule, [dayKey]: { ...day, exercises: updated } });
  };

  const handleSavePlan = async (asDraft = false) => {
    if (!selectedMemberId) {
      toast.error('Please select a member for this workout plan.');
      return;
    }
    if (!planTitle.trim()) {
      toast.error('Please provide a routine title.');
      return;
    }
    try {
      setSavingPlan(true);
      const payload = {
        member_id: Number(selectedMemberId),
        title: planTitle,
        goal: planGoal,
        difficulty: planDifficulty,
        days_per_week: Number(planDaysPerWeek),
        schedule: planSchedule,
        notes: planNotes,
        start_date: planStartDate,
        end_date: planEndDate,
        status: asDraft ? 'draft' : 'active',
      };
      if (editingPlanId) {
        await api.put(`/workout-plans/${editingPlanId}`, payload);
        toast.success('Workout routine updated!');
      } else {
        await api.post('/workout-plans', payload);
        toast.success('Workout plan successfully assigned to member!');
      }
      setBuilderOpen(false);
      fetchData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  };

  const handleCreateCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    try {
      setCreatingExercise(true);
      const res = await api.post('/exercises', {
        name: newExName,
        target_muscle: newExMuscle,
        equipment: newExEquipment,
        difficulty: 'intermediate',
        instructions: '',
      });
      toast.success(`Custom exercise '${newExName}' added to gym library!`);
      setNewExName('');
      setExercises((prev) => [res.data.exercise, ...prev]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingExercise(false);
    }
  };

  const filteredPlans = plans.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.member?.member_code?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesDiff = difficultyFilter === 'all' || p.difficulty === difficultyFilter;
    return matchesSearch && matchesStatus && matchesDiff;
  });

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-ak-line">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-red-500/10 text-ak-red"><Dumbbell className="w-6 h-6" /></div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">{t('fit.workout_routines_exercises', 'Workout Routines & Exercises')}</h1>
            <p className="text-xs md:text-sm text-slate-500 dark:text-ak-muted mt-0.5">{t('fit.personalized_training_programs_reusable_', 'Personalized training programs, reusable exercise database and ready-made workout templates')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setLibraryOpen(true)} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-ak-surface dark:hover:bg-ak-sunken text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 border border-slate-300 dark:border-ak-line cursor-pointer">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            <span>{t('fit.exercise_library', 'Exercise Library (')}{exercises.length})</span>
          </button>
          <button onClick={() => setTemplatesOpen(true)} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-ak-surface dark:hover:bg-ak-sunken text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 border border-slate-300 dark:border-ak-line cursor-pointer">
            <Layers className="w-4 h-4 text-amber-500" />
            <span>{t('fit.templates', 'Templates (')}{(Array.isArray(templates) ? templates : []).length})</span>
          </button>
          <button onClick={() => openNewPlanBuilder()} className="px-5 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-extrabold flex items-center gap-2 shadow-[var(--ak-shadow-card)] cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>{t('fit.create_workout_plan', '+ Create Workout Plan')}</span>
          </button>
        </div>
      </div>

      {error && <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.active_routines', 'Active Routines')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{plans.filter((p) => p.status === 'active').length}</span><Flame className="w-5 h-5 text-ak-red" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.drafts_revisions', 'Drafts & Revisions')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{plans.filter((p) => p.status === 'draft' || p.status === 'paused').length}</span><History className="w-5 h-5 text-amber-500" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.exercise_database', 'Exercise Database')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{exercises.length}</span><Dumbbell className="w-5 h-5 text-emerald-500" /></div></div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line"><span className="text-[13px] font-bold text-slate-500 block">{t('fit.ready_templates', 'Ready Templates')}</span><div className="flex items-center justify-between mt-2"><span className="text-2xl font-extrabold text-slate-900 dark:text-white">{(Array.isArray(templates) ? templates : []).length}</span><Sparkles className="w-5 h-5 text-indigo-500" /></div></div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t('fit.search_member_routine_title_member', 'Search member, routine title, member code...')} className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs" />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium cursor-pointer">
            <option value="all">{t('fit.all_statuses', 'All Statuses')}</option>
            <option value="active">{t('fit.active_plans', 'Active Plans')}</option>
            <option value="draft">{t('fit.drafts', 'Drafts')}</option>
            <option value="paused">{t('fit.paused', 'Paused')}</option>
            <option value="archived">{t('fit.archived_past', 'Archived / Past')}</option>
          </select>
          <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-xs font-medium cursor-pointer">
            <option value="all">{t('fit.all_difficulties', 'All Difficulties')}</option>
            <option value="beginner">{t('fit.beginner', 'Beginner')}</option>
            <option value="intermediate">{t('fit.intermediate', 'Intermediate')}</option>
            <option value="advanced">{t('fit.advanced', 'Advanced')}</option>
          </select>
          <button onClick={fetchData} className="p-2 rounded-xl bg-white dark:bg-ak-chalk border border-slate-200 dark:border-ak-line text-slate-500 hover:text-slate-900 cursor-pointer"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      <WorkoutPlansGrid loading={loading} filteredPlans={filteredPlans} onCreateNew={() => openNewPlanBuilder()} onDuplicate={handleDuplicatePlan} onEdit={openEditPlan} onView={setViewPlan} onToggleStatus={handleToggleStatus} />

      <WorkoutBuilderModal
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
        planDifficulty={planDifficulty}
        setPlanDifficulty={setPlanDifficulty}
        planDaysPerWeek={planDaysPerWeek}
        setPlanDaysPerWeek={setPlanDaysPerWeek}
        planStartDate={planStartDate}
        setPlanStartDate={setPlanStartDate}
        planEndDate={planEndDate}
        setPlanEndDate={setPlanEndDate}
        planSchedule={planSchedule}
        setPlanSchedule={setPlanSchedule}
        planNotes={planNotes}
        setPlanNotes={setPlanNotes}
        savingPlan={savingPlan}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onAddExercise={addExerciseToDay}
        onRemoveExercise={removeExerciseFromDay}
        onUpdateExercise={updateExerciseItem}
        onSavePlan={handleSavePlan}
      />

      <WorkoutModals
        libraryOpen={libraryOpen}
        setLibraryOpen={setLibraryOpen}
        exercises={exercises}
        libMuscleFilter={libMuscleFilter}
        setLibMuscleFilter={setLibMuscleFilter}
        libSearchQuery={libSearchQuery}
        setLibSearchQuery={setLibSearchQuery}
        newExName={newExName}
        setNewExName={setNewExName}
        newExMuscle={newExMuscle}
        setNewExMuscle={setNewExMuscle}
        newExEquipment={newExEquipment}
        setNewExEquipment={setNewExEquipment}
        creatingExercise={creatingExercise}
        onCreateCustomExercise={handleCreateCustomExercise}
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
