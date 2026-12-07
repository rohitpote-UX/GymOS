import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, CheckCircle2, Clock, Dumbbell, Plus, Users, Wallet } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { TrainerModals } from './TrainerModals';
import { TrainersTabs } from './TrainersTabs';
import type { PayoutReportRow, PtSession, StaffLeave, Trainer } from './types';

export default function TrainersPage() {
  const { t } = useTranslation();
  const { user, activeBranchId } = useAuth();
  const [activeTab, setActiveTab] = useState<'roster' | 'sessions' | 'leaves' | 'payouts'>('roster');

  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [sessions, setSessions] = useState<PtSession[]>([]);
  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [payouts, setPayouts] = useState<PayoutReportRow[]>([]);
  const [members, setMembers] = useState<any[]>([]);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    member_id: '',
    trainer_id: '',
    session_date: new Date().toISOString().split('T')[0],
    start_time: '18:00',
    duration_minutes: '60',
    notes: '',
  });

  const [completeModalSession, setCompleteModalSession] = useState<PtSession | null>(null);
  const [completeForm, setCompleteForm] = useState({ trainer_notes: '', client_feedback: '' });

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'casual',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: '',
  });

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwnerOrManager = user?.role === 'gym_owner' || user?.role === 'branch_manager';

  const fetchData = async () => {
    try {
      const params = activeBranchId ? { branch_id: activeBranchId } : {};
      const [resTrainers, resSessions, resLeaves, resPayouts, resMembers] = await Promise.all([
        api.get('/trainers', { params }),
        api.get('/pt-sessions', { params }),
        api.get('/staff-leaves', { params }),
        api.get('/trainers/performance-report', { params }),
        api.get('/members', { params: { per_page: 100 } }),
      ]);
      setTrainers(resTrainers.data || []);
      setSessions(resSessions.data.data || resSessions.data || []);
      setLeaves(resLeaves.data || []);
      setPayouts(resPayouts.data.trainers || []);
      setMembers(resMembers.data.data || resMembers.data || []);
    } catch (err) {
      console.error('Failed to load trainer data', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeBranchId]);

  const handleScheduleSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post('/pt-sessions', {
        ...scheduleForm,
        member_id: parseInt(scheduleForm.member_id, 10),
        trainer_id: parseInt(scheduleForm.trainer_id, 10),
        duration_minutes: parseInt(scheduleForm.duration_minutes, 10) || 60,
        branch_id: activeBranchId,
      });
      setSuccess('Personal training session scheduled successfully.');
      setScheduleModalOpen(false);
      setScheduleForm({
        member_id: '',
        trainer_id: '',
        session_date: new Date().toISOString().split('T')[0],
        start_time: '18:00',
        duration_minutes: '60',
        notes: '',
      });
      fetchData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to schedule session.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalSession) return;
    setSaving(true);
    setError(null);
    try {
      await api.post(`/pt-sessions/${completeModalSession.id}/complete`, completeForm);
      setSuccess('Session marked as completed. Completed count updated.');
      setCompleteModalSession(null);
      fetchData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to complete session.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post('/staff-leaves', { ...leaveForm, branch_id: activeBranchId });
      setSuccess('Leave request submitted successfully.');
      setLeaveModalOpen(false);
      fetchData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit leave.');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewLeave = async (leaveId: number, status: 'approved' | 'rejected') => {
    try {
      await api.post(`/staff-leaves/${leaveId}/review`, { status });
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to review leave.');
    }
  };

  return (
    <div className="w-full min-w-0 p-3 sm:p-6 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Dumbbell className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{t('trainers.title', 'Staff & Personal Trainers')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('trainers.subtitle', 'Manage fitness coaches, 1-on-1 PT sessions, compensation payouts, and staff leaves.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setError(null); setScheduleModalOpen(true); }}
            className="bg-ak-red-solid hover:bg-ak-red-hover text-white font-semibold px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow-[var(--ak-shadow-card)] cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('trainers.log_session', 'Schedule PT Session')}
          </button>
          <button
            onClick={() => { setError(null); setLeaveModalOpen(true); }}
            className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            {t('common.details', 'Request Leave')}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 px-4 py-3 rounded-xl text-xs">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 px-4 py-3 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('roster')}
          className={`pb-3 border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'roster' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          {t('fit.trainer_profiles_roster', 'Trainer Profiles & Roster (')}{trainers.length})
        </button>
        <button
          onClick={() => setActiveTab('sessions')}
          className={`pb-3 border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'sessions' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4" />
          {t('fit.pt_sessions_calendar', 'PT Sessions Calendar (')}{sessions.length})
        </button>
        <button
          onClick={() => setActiveTab('payouts')}
          className={`pb-3 border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'payouts' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Wallet className="w-4 h-4" />
          {t('fit.performance_salary_payouts', 'Performance & Salary Payouts')}
        </button>
        <button
          onClick={() => setActiveTab('leaves')}
          className={`pb-3 border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'leaves' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          {t('fit.staff_leaves', 'Staff Leaves (')}{leaves.length})
        </button>
      </div>

      <TrainersTabs
        activeTab={activeTab}
        trainers={trainers}
        sessions={sessions}
        leaves={leaves}
        payouts={payouts}
        isOwnerOrManager={isOwnerOrManager}
        onCompleteSession={(sess) => { setError(null); setCompleteModalSession(sess); }}
        onReviewLeave={handleReviewLeave}
      />

      <TrainerModals
        scheduleModalOpen={scheduleModalOpen}
        setScheduleModalOpen={setScheduleModalOpen}
        scheduleForm={scheduleForm}
        setScheduleForm={setScheduleForm}
        members={members}
        trainers={trainers}
        onScheduleSession={handleScheduleSession}
        completeModalSession={completeModalSession}
        setCompleteModalSession={setCompleteModalSession}
        completeForm={completeForm}
        setCompleteForm={setCompleteForm}
        onCompleteSession={handleCompleteSession}
        leaveModalOpen={leaveModalOpen}
        setLeaveModalOpen={setLeaveModalOpen}
        leaveForm={leaveForm}
        setLeaveForm={setLeaveForm}
        onRequestLeave={handleRequestLeave}
        saving={saving}
      />
    </div>
  );
}
