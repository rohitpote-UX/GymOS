import React from 'react';
import { Utensils, X } from 'lucide-react';
import type { AssignedMember, PtSessionItem } from './types';

interface Props {
  completeModalSession: PtSessionItem | null;
  setCompleteModalSession: (v: PtSessionItem | null) => void;
  completionNotes: string;
  setCompletionNotes: (v: string) => void;
  completing: boolean;
  onCompleteSession: (e: React.FormEvent) => void;

  workoutModalMember: AssignedMember | null;
  setWorkoutModalMember: (v: AssignedMember | null) => void;
  workoutTitle: string;
  setWorkoutTitle: (v: string) => void;
  workoutGoal: string;
  setWorkoutGoal: (v: string) => void;
  workoutDifficulty: string;
  setWorkoutDifficulty: (v: string) => void;
  daysCount: number;
  setDaysCount: (v: number) => void;
  coachNotes: string;
  setCoachNotes: (v: string) => void;
  isAssigningWorkout: boolean;
  onAssignWorkoutSubmit: (e: React.FormEvent) => void;

  progressModalMember: AssignedMember | null;
  setProgressModalMember: (v: AssignedMember | null) => void;
  weightKg: string;
  setWeightKg: (v: string) => void;
  bodyFat: string;
  setBodyFat: (v: string) => void;
  chestCm: string;
  setChestCm: (v: string) => void;
  waistCm: string;
  setWaistCm: (v: string) => void;
  armsCm: string;
  setArmsCm: (v: string) => void;
  progressNotes: string;
  setProgressNotes: (v: string) => void;
  isLoggingProgress: boolean;
  onLogProgressSubmit: (e: React.FormEvent) => void;

  dietModalMember: AssignedMember | null;
  setDietModalMember: (v: AssignedMember | null) => void;
  dietTitle: string;
  setDietTitle: (v: string) => void;
  dietGoal: string;
  setDietGoal: (v: string) => void;
  dietaryPref: string;
  setDietaryPref: (v: string) => void;
  dietCals: number;
  setDietCals: (v: number) => void;
  dietProtein: number;
  setDietProtein: (v: number) => void;
  dietNotes: string;
  setDietNotes: (v: string) => void;
  isAssigningDiet: boolean;
  onAssignDietSubmit: (e: React.FormEvent) => void;
}

export const PortalModals: React.FC<Props> = (p) => {
  return (
    <>
      {p.completeModalSession && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Complete PT Session</h3>
              <button onClick={() => p.setCompleteModalSession(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Sign off workout session for:{' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {p.completeModalSession.member?.first_name} ({p.completeModalSession.member?.member_code})
              </span>
            </p>
            <form onSubmit={p.onCompleteSession} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Session Notes & Client Performance</label>
                <textarea rows={3} placeholder="e.g. Completed heavy squats and leg presses." value={p.completionNotes} onChange={(e) => p.setCompletionNotes(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => p.setCompleteModalSession(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={p.completing} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer">
                  {p.completing ? 'Signing off...' : 'Confirm Completion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {p.workoutModalMember && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Assign Routine: {p.workoutModalMember.first_name} {p.workoutModalMember.last_name}
              </h3>
              <button onClick={() => p.setWorkoutModalMember(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={p.onAssignWorkoutSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Routine Title</label>
                <input type="text" required value={p.workoutTitle} onChange={(e) => p.setWorkoutTitle(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Training Goal</label>
                  <select value={p.workoutGoal} onChange={(e) => p.setWorkoutGoal(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                    <option value="muscle_hypertrophy">Muscle Hypertrophy</option>
                    <option value="fat_loss">Fat Loss / Conditioning</option>
                    <option value="strength">Raw Power & Strength</option>
                    <option value="endurance">Endurance & Mobility</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Difficulty</label>
                  <select value={p.workoutDifficulty} onChange={(e) => p.setWorkoutDifficulty(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced / Pro</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Days Per Week</label>
                <input type="number" min={1} max={7} value={p.daysCount} onChange={(e) => p.setDaysCount(Number(e.target.value))} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Coach Instructions</label>
                <textarea rows={2} placeholder="Focus on mind-muscle connection and progressive overload..." value={p.coachNotes} onChange={(e) => p.setCoachNotes(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => p.setWorkoutModalMember(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={p.isAssigningWorkout} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer">
                  {p.isAssigningWorkout ? 'Assigning...' : 'Save & Publish Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {p.progressModalMember && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Log Biometrics: {p.progressModalMember.first_name} {p.progressModalMember.last_name}
              </h3>
              <button onClick={() => p.setProgressModalMember(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={p.onLogProgressSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Body Weight (kg)</label>
                  <input type="number" step="0.1" required value={p.weightKg} onChange={(e) => p.setWeightKg(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Body Fat (%)</label>
                  <input type="number" step="0.1" value={p.bodyFat} onChange={(e) => p.setBodyFat(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Chest (cm)</label>
                  <input type="number" step="0.5" value={p.chestCm} onChange={(e) => p.setChestCm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Waist (cm)</label>
                  <input type="number" step="0.5" value={p.waistCm} onChange={(e) => p.setWaistCm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Arms (cm)</label>
                  <input type="number" step="0.5" value={p.armsCm} onChange={(e) => p.setArmsCm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Coach Notes</label>
                <textarea rows={2} placeholder="e.g. Body fat dropped by 1.2%." value={p.progressNotes} onChange={(e) => p.setProgressNotes(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => p.setProgressModalMember(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={p.isLoggingProgress} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer">
                  {p.isLoggingProgress ? 'Saving...' : 'Save Measurements'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {p.dietModalMember && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Utensils className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Assign Diet Plan — {p.dietModalMember.first_name}</span>
              </h3>
              <button onClick={() => p.setDietModalMember(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={p.onAssignDietSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Diet Title *</label>
                <input type="text" required value={p.dietTitle} onChange={(e) => p.setDietTitle(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Goal</label>
                  <select value={p.dietGoal} onChange={(e) => p.setDietGoal(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                    <option value="muscle_gain">Muscle Gain</option>
                    <option value="fat_loss">Fat Loss</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Dietary Preference</label>
                  <select value={p.dietaryPref} onChange={(e) => p.setDietaryPref(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white">
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                    <option value="vegan">Vegan</option>
                    <option value="eggetarian">Eggetarian</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Target Calories (kcal)</label>
                  <input type="number" value={p.dietCals} onChange={(e) => p.setDietCals(Number(e.target.value))} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Protein (g)</label>
                  <input type="number" value={p.dietProtein} onChange={(e) => p.setDietProtein(Number(e.target.value))} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white tabular-nums" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Coach Nutrition Guidelines</label>
                <textarea rows={2} placeholder="e.g. Drink 3.5L water daily." value={p.dietNotes} onChange={(e) => p.setDietNotes(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white" />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => p.setDietModalMember(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={p.isAssigningDiet} className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer">
                  {p.isAssigningDiet ? 'Assigning...' : 'Assign Diet Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
