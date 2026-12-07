import React from 'react';
import { Calendar, CheckCircle2, Dumbbell } from 'lucide-react';
import type { PtSession, Trainer } from './types';

interface Props {
  scheduleModalOpen: boolean;
  setScheduleModalOpen: (v: boolean) => void;
  scheduleForm: any;
  setScheduleForm: (v: any) => void;
  members: any[];
  trainers: Trainer[];
  onScheduleSession: (e: React.FormEvent) => void;
  completeModalSession: PtSession | null;
  setCompleteModalSession: (v: PtSession | null) => void;
  completeForm: { trainer_notes: string; client_feedback: string };
  setCompleteForm: (v: { trainer_notes: string; client_feedback: string }) => void;
  onCompleteSession: (e: React.FormEvent) => void;
  leaveModalOpen: boolean;
  setLeaveModalOpen: (v: boolean) => void;
  leaveForm: any;
  setLeaveForm: (v: any) => void;
  onRequestLeave: (e: React.FormEvent) => void;
  saving: boolean;
}

export const TrainerModals: React.FC<Props> = ({
  scheduleModalOpen,
  setScheduleModalOpen,
  scheduleForm,
  setScheduleForm,
  members,
  trainers,
  onScheduleSession,
  completeModalSession,
  setCompleteModalSession,
  completeForm,
  setCompleteForm,
  onCompleteSession,
  leaveModalOpen,
  setLeaveModalOpen,
  leaveForm,
  setLeaveForm,
  onRequestLeave,
  saving,
}) => {
  return (
    <>
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-[var(--ak-shadow-card)]">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Dumbbell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Schedule Personal Training Session
              </h2>
              <button onClick={() => setScheduleModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs cursor-pointer">✕</button>
            </div>

            <form onSubmit={onScheduleSession} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Select Member *</label>
                <select
                  required
                  value={scheduleForm.member_id}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, member_id: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Choose member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.first_name} {m.last_name} ({m.member_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Select Trainer *</label>
                <select
                  required
                  value={scheduleForm.trainer_id}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, trainer_id: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Choose trainer...</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.specialization || 'Trainer'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Session Date *</label>
                  <input
                    type="date"
                    required
                    value={scheduleForm.session_date}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, session_date: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Start Time</label>
                  <input
                    type="time"
                    value={scheduleForm.start_time}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Workout Focus / Routine Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Chest hypertrophy and rotator cuff warm-up..."
                  value={scheduleForm.notes}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setScheduleModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="bg-ak-red-solid hover:bg-ak-red-hover disabled:opacity-50 text-white font-bold px-5 py-2 rounded-xl cursor-pointer">
                  {saving ? 'Scheduling...' : 'Confirm Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {completeModalSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-[var(--ak-shadow-card)]">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Record Session Completion
              </h2>
              <button onClick={() => setCompleteModalSession(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs cursor-pointer">✕</button>
            </div>

            <form onSubmit={onCompleteSession} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Trainer Feedback & PR Achieved</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Completed 4 sets of squat @ 100kg, great form."
                  value={completeForm.trainer_notes}
                  onChange={(e) => setCompleteForm({ ...completeForm, trainer_notes: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Client Feedback (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. High intensity, requested quad recovery stretch."
                  value={completeForm.client_feedback}
                  onChange={(e) => setCompleteForm({ ...completeForm, client_feedback: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setCompleteModalSession(null)} className="px-4 py-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="bg-ak-red-solid hover:bg-ak-red-hover disabled:opacity-50 text-white font-bold px-5 py-2 rounded-xl cursor-pointer">
                  {saving ? 'Completing...' : 'Mark Completed & Log Payout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-[var(--ak-shadow-card)]">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                Staff Leave Request
              </h2>
              <button onClick={() => setLeaveModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs cursor-pointer">✕</button>
            </div>

            <form onSubmit={onRequestLeave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Leave Type *</label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="casual">Casual Leave</option>
                  <option value="sick">Sick Leave</option>
                  <option value="annual">Annual / Vacation</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.start_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.end_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Reason for Leave</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Family function, exam preparation, unwell..."
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setLeaveModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="bg-ak-red-solid hover:bg-ak-red-hover disabled:opacity-50 text-white font-bold px-5 py-2 rounded-xl cursor-pointer">
                  {saving ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
