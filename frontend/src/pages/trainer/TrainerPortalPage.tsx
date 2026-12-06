import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  Dumbbell,
  RefreshCw,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { toast } from '../../components/feedback/feedbackStore';
import { PortalModals } from './PortalModals';
import { PortalSections } from './PortalSections';
import type { AssignedMember, PtSessionItem, TrainerMetrics } from './types';

export default function TrainerPortalPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<TrainerMetrics | null>(null);
  const [members, setMembers] = useState<AssignedMember[]>([]);
  const [sessions, setSessions] = useState<PtSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [completeModalSession, setCompleteModalSession] = useState<PtSessionItem | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [completing, setCompleting] = useState(false);

  const [workoutModalMember, setWorkoutModalMember] = useState<AssignedMember | null>(null);
  const [workoutTitle, setWorkoutTitle] = useState('Hypertrophy 4-Day Split');
  const [workoutGoal, setWorkoutGoal] = useState('muscle_hypertrophy');
  const [workoutDifficulty, setWorkoutDifficulty] = useState('intermediate');
  const [daysCount, setDaysCount] = useState(4);
  const [coachNotes, setCoachNotes] = useState('');
  const [isAssigningWorkout, setIsAssigningWorkout] = useState(false);

  const [progressModalMember, setProgressModalMember] = useState<AssignedMember | null>(null);
  const [weightKg, setWeightKg] = useState('75.0');
  const [bodyFat, setBodyFat] = useState('15.0');
  const [chestCm, setChestCm] = useState('102');
  const [waistCm, setWaistCm] = useState('82');
  const [armsCm, setArmsCm] = useState('38');
  const [progressNotes, setProgressNotes] = useState('');
  const [isLoggingProgress, setIsLoggingProgress] = useState(false);

  const [dietModalMember, setDietModalMember] = useState<AssignedMember | null>(null);
  const [dietTitle, setDietTitle] = useState('High-Protein Balanced Nutrition');
  const [dietGoal, setDietGoal] = useState('muscle_gain');
  const [dietaryPref, setDietaryPref] = useState('vegetarian');
  const [dietCals, setDietCals] = useState(2200);
  const [dietProtein, setDietProtein] = useState(130);
  const [dietNotes, setDietNotes] = useState('');
  const [isAssigningDiet, setIsAssigningDiet] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const fetchTrainerData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [dashRes, memRes, sessRes] = await Promise.all([
        api.get('/trainer-portal/dashboard'),
        api.get('/trainer-portal/members').catch(() => ({ data: { members: [] } })),
        api.get('/trainer-portal/sessions').catch(() => ({ data: { sessions: [] } })),
      ]);

      const rawMembers = memRes.data?.members?.data ?? memRes.data?.members ?? memRes.data?.data ?? memRes.data;
      const rawSessions = sessRes.data?.sessions?.data ?? sessRes.data?.sessions ?? sessRes.data?.data ?? sessRes.data;

      setMetrics(dashRes.data?.metrics || null);
      setMembers(Array.isArray(rawMembers) ? rawMembers : []);
      setSessions(Array.isArray(rawSessions) ? rawSessions : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainerData();
  }, []);

  const handleCompleteSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalSession) return;
    try {
      setCompleting(true);
      await api.post(`/trainer-portal/sessions/${completeModalSession.id}/complete`, { notes: completionNotes });
      setCompleteModalSession(null);
      setCompletionNotes('');
      setSuccessToast('PT Session logged and marked completed!');
      setTimeout(() => setSuccessToast(null), 4000);
      fetchTrainerData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCompleting(false);
    }
  };

  const handleAssignWorkoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workoutModalMember) return;
    try {
      setIsAssigningWorkout(true);
      await api.post('/trainer-portal/assign-workout', {
        member_id: workoutModalMember.id,
        title: workoutTitle,
        goal: workoutGoal,
        difficulty: workoutDifficulty,
        days_per_week: Number(daysCount),
        coach_notes: coachNotes,
        exercises: [
          {
            day: 'Day 1: Chest & Triceps',
            items: [
              { name: 'Barbell Incline Press', sets: 4, reps: '8-10' },
              { name: 'Dumbbell Flat Bench', sets: 3, reps: '10-12' },
            ],
          },
        ],
      });
      setWorkoutModalMember(null);
      setSuccessToast(`Workout plan assigned to ${workoutModalMember.first_name}!`);
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsAssigningWorkout(false);
    }
  };

  const handleLogProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progressModalMember) return;
    try {
      setIsLoggingProgress(true);
      await api.post('/trainer-portal/log-progress', {
        member_id: progressModalMember.id,
        weight_kg: Number(weightKg),
        body_fat_percent: Number(bodyFat),
        chest_cm: Number(chestCm),
        waist_cm: Number(waistCm),
        arms_cm: Number(armsCm),
        notes: progressNotes,
      });
      setProgressModalMember(null);
      setSuccessToast(`Physical progress recorded for ${progressModalMember.first_name}!`);
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsLoggingProgress(false);
    }
  };

  const handleAssignDietSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dietModalMember) return;
    try {
      setIsAssigningDiet(true);
      await api.post('/trainer-portal/assign-diet', {
        member_id: dietModalMember.id,
        title: dietTitle,
        goal: dietGoal,
        dietary_preference: dietaryPref,
        target_calories: Number(dietCals),
        target_protein_g: Number(dietProtein),
        target_carbs_g: 220,
        target_fat_g: 65,
        notes: dietNotes,
        meals: [
          {
            slot_name: 'Breakfast',
            time_hint: '08:30 AM',
            items: [{ food_name: 'Rolled Oats with Milk', quantity: '80g oats + 250ml milk', calories: 380, protein: 16, carbs: 60, fat: 7 }],
          },
        ],
      });
      setDietModalMember(null);
      setSuccessToast(`Diet & Nutrition plan assigned to ${dietModalMember.first_name}!`);
      setTimeout(() => setSuccessToast(null), 4000);
      fetchTrainerData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsAssigningDiet(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-ak-line dark:border-ak-line">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-gym-title font-display font-bold text-ak-ink dark:text-ak-ink flex items-center gap-2">
              <Dumbbell className="w-6 h-6 text-gym-red" />
              <span>{t('trainer.title', 'Trainer & Coach Portal')}</span>
            </h1>
            <span className="badge-gym-red shrink-0">Coach: {user?.name}</span>
          </div>
          <p className="text-gym-sub">{t('trainer.subtitle', 'Assigned member roster, PT session logs and performance tracking')}</p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          <Link to="/workouts" className="btn-gym-secondary text-xs min-h-[38px] px-3.5 py-1.5 font-bold">
            <Dumbbell className="w-3.5 h-3.5 text-gym-red" />
            <span>Workout Plans</span>
          </Link>
          <Link to="/diets" className="btn-gym-secondary text-xs min-h-[38px] px-3.5 py-1.5 font-bold">
            <Utensils className="w-3.5 h-3.5 text-gym-red" />
            <span>Diet Plans</span>
          </Link>
          <LanguageSwitcher variant="dropdown" />
          <button onClick={fetchTrainerData} className="btn-gym-secondary text-xs min-h-[38px] px-3 py-1.5" disabled={loading}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {successToast && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-500 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
        <div className="card-gym flex flex-col justify-between">
          <div className="flex items-center justify-between text-ak-muted"><span className="text-gym-micro">Assigned Members</span><Users className="w-4 h-4 text-gym-red" /></div>
          <div className="text-gym-hero text-ak-ink mt-2">{metrics?.assigned_members_count || members.length}</div>
          <span className="text-gym-sub text-[11px] mt-1">Active athletes</span>
        </div>
        <div className="card-gym flex flex-col justify-between">
          <div className="flex items-center justify-between text-ak-muted"><span className="text-gym-micro">PT Conducted (Mo)</span><Activity className="w-4 h-4 text-sky-500" /></div>
          <div className="text-gym-hero text-ak-ink mt-2">{metrics?.completed_sessions_this_month || 0}</div>
          <span className="text-gym-sub text-[11px] mt-1">Sessions signed off</span>
        </div>
        <div className="card-gym flex flex-col justify-between">
          <div className="flex items-center justify-between text-ak-muted"><span className="text-gym-micro">Today's Sessions</span><Calendar className="w-4 h-4 text-amber-500" /></div>
          <div className="text-gym-hero text-ak-ink mt-2">{metrics?.scheduled_sessions_today || sessions.filter((s) => s.status === 'scheduled').length}</div>
          <span className="text-gym-sub text-[11px] mt-1">On schedule</span>
        </div>
        <div className="card-gym flex flex-col justify-between">
          <div className="flex items-center justify-between text-ak-muted"><span className="text-gym-micro">Estimated PT Earnings</span><TrendingUp className="w-4 h-4 text-gym-red" /></div>
          <div className="text-gym-hero text-gym-red mt-2 tabular-nums">₹{(metrics?.total_pt_earnings || 0).toLocaleString('en-IN')}</div>
          <span className="text-gym-sub text-[11px] mt-1">Commission & payouts</span>
        </div>
      </div>

      <PortalSections
        sessions={sessions}
        members={members}
        onCompleteSession={(sess) => { setCompleteModalSession(sess); setCompletionNotes(''); }}
        onOpenWorkout={(m) => { setWorkoutModalMember(m); setWorkoutTitle('Hypertrophy 4-Day Split'); }}
        onOpenDiet={(m) => { setDietModalMember(m); setDietTitle('Personalized Nutrition Routine'); }}
        onOpenProgress={(m) => { setProgressModalMember(m); setProgressNotes(''); }}
      />

      <PortalModals
        completeModalSession={completeModalSession}
        setCompleteModalSession={setCompleteModalSession}
        completionNotes={completionNotes}
        setCompletionNotes={setCompletionNotes}
        completing={completing}
        onCompleteSession={handleCompleteSession}
        workoutModalMember={workoutModalMember}
        setWorkoutModalMember={setWorkoutModalMember}
        workoutTitle={workoutTitle}
        setWorkoutTitle={setWorkoutTitle}
        workoutGoal={workoutGoal}
        setWorkoutGoal={setWorkoutGoal}
        workoutDifficulty={workoutDifficulty}
        setWorkoutDifficulty={setWorkoutDifficulty}
        daysCount={daysCount}
        setDaysCount={setDaysCount}
        coachNotes={coachNotes}
        setCoachNotes={setCoachNotes}
        isAssigningWorkout={isAssigningWorkout}
        onAssignWorkoutSubmit={handleAssignWorkoutSubmit}
        progressModalMember={progressModalMember}
        setProgressModalMember={setProgressModalMember}
        weightKg={weightKg}
        setWeightKg={setWeightKg}
        bodyFat={bodyFat}
        setBodyFat={setBodyFat}
        chestCm={chestCm}
        setChestCm={setChestCm}
        waistCm={waistCm}
        setWaistCm={setWaistCm}
        armsCm={armsCm}
        setArmsCm={setArmsCm}
        progressNotes={progressNotes}
        setProgressNotes={setProgressNotes}
        isLoggingProgress={isLoggingProgress}
        onLogProgressSubmit={handleLogProgressSubmit}
        dietModalMember={dietModalMember}
        setDietModalMember={setDietModalMember}
        dietTitle={dietTitle}
        setDietTitle={setDietTitle}
        dietGoal={dietGoal}
        setDietGoal={setDietGoal}
        dietaryPref={dietaryPref}
        setDietaryPref={setDietaryPref}
        dietCals={dietCals}
        setDietCals={setDietCals}
        dietProtein={dietProtein}
        setDietProtein={setDietProtein}
        dietNotes={dietNotes}
        setDietNotes={setDietNotes}
        isAssigningDiet={isAssigningDiet}
        onAssignDietSubmit={handleAssignDietSubmit}
      />
    </div>
  );
}
