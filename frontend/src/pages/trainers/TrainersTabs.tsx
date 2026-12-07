import { useTranslation } from 'react-i18next';
import React from 'react';
import type { PayoutReportRow, PtSession, StaffLeave, Trainer } from './types';

interface Props {
  activeTab: 'roster' | 'sessions' | 'leaves' | 'payouts';
  trainers: Trainer[];
  sessions: PtSession[];
  leaves: StaffLeave[];
  payouts: PayoutReportRow[];
  isOwnerOrManager: boolean;
  onCompleteSession: (sess: PtSession) => void;
  onReviewLeave: (leaveId: number, status: 'approved' | 'rejected') => void;
}

export const TrainersTabs: React.FC<Props> = ({
  activeTab,
  trainers,
  sessions,
  leaves,
  payouts,
  isOwnerOrManager,
  onCompleteSession,
  onReviewLeave,
}) => {
  const { t } = useTranslation();
  if (activeTab === 'roster') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {trainers.map((tr) => (
          <div
            key={tr.id}
            className="bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none border border-slate-200 dark:border-slate-800 rounded-2xl p-5 backdrop-blur-sm space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-ak-sunken border border-ak-line flex items-center justify-center font-bold text-ak-ink text-base">
                  {tr.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">{tr.name}</h3>
                  <p className="text-[13px] text-emerald-600 dark:text-emerald-400 font-medium">{tr.specialization || 'Fitness Coach'}</p>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">{tr.phone}</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[13px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                {t('fit.trainer', 'TRAINER')}
              </span>
            </div>

            {tr.bio && <p className="text-xs text-slate-500 dark:text-slate-400 italic line-clamp-2">"{tr.bio}"</p>}

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-xs">
              <div className="bg-slate-50 dark:bg-ak-surface p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[13px] text-slate-500 dark:text-slate-400 font-semibold block">{t('fit.base_salary', 'Base Salary')}</span>
                <span className="font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  ₹{Number(tr.base_salary || 0).toLocaleString('en-IN')}{t('fit.mo', '/mo')}
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-ak-surface p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[13px] text-slate-500 dark:text-slate-400 font-semibold block">{t('fit.per_session_rate', 'Per Session Rate')}</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block tabular-nums">
                  ₹{Number(tr.pt_session_rate || 0).toLocaleString('en-IN')}{t('fit.sess', '/sess')}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>{t('fit.active_clients', 'Active Clients:')} <strong className="text-slate-900 dark:text-white">{tr.active_clients_count || 0}</strong></span>
              <span>{t('fit.sessions_mtd', 'Sessions (MTD):')} <strong className="text-emerald-600 dark:text-emerald-400">{tr.completed_sessions_this_month || 0}</strong></span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activeTab === 'sessions') {
    return (
      <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden backdrop-blur-sm">
        {sessions.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
            {t('fit.no_personal_training_sessions_scheduled', 'No personal training sessions scheduled. Click "Schedule PT Session" above.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none font-medium">
                  <th className="py-3 px-4">{t('fit.date_time', 'Date & Time')}</th>
                  <th className="py-3 px-4">{t('fit.member', 'Member')}</th>
                  <th className="py-3 px-4">{t('fit.trainer_2', 'Trainer')}</th>
                  <th className="py-3 px-4">{t('fit.duration', 'Duration')}</th>
                  <th className="py-3 px-4">{t('fit.status', 'Status')}</th>
                  <th className="py-3 px-4">{t('fit.workout_notes', 'Workout Notes')}</th>
                  <th className="py-3 px-4 text-right">{t('fit.action', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                {sessions.map((sess) => {
                  const isCompleted = sess.status === 'completed';
                  return (
                    <tr key={sess.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 text-slate-900 dark:text-white tabular-nums">
                        {sess.session_date}
                        {sess.start_time && <span className="text-slate-500 dark:text-slate-400 ml-1.5">{sess.start_time}</span>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {sess.member ? `${sess.member.first_name} ${sess.member.last_name}` : 'Member'}
                        </div>
                        {sess.member?.member_code && (
                          <span className="text-[13px] text-slate-500 dark:text-slate-400 font-mono">{sess.member.member_code}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-medium">
                        {sess.trainer?.name || 'Coach'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{sess.duration_minutes} {t('fit.mins', 'mins')}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[13px] font-bold border ${
                            isCompleted
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30'
                          }`}
                        >
                          {sess.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                        {sess.trainer_notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {!isCompleted && (
                          <button
                            onClick={() => onCompleteSession(sess)}
                            className="px-2.5 py-1 bg-ak-surface border border-ak-line text-ak-ink hover:bg-ak-sunken font-bold rounded-lg transition-colors cursor-pointer text-[13px]"
                          >
                            {t('fit.mark_completed', 'Mark Completed')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'payouts') {
    return (
      <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden backdrop-blur-sm">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white text-xs">
            {t('fit.trainer_compensation_payout_audit_month', 'Trainer Compensation & Payout Audit (Month-To-Date)')}
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('fit.automated_server_side_formula_fixed', 'Automated server-side formula: Fixed Base Salary + (Completed PT Sessions × Per-Session Payout Rate)')}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none font-medium">
                <th className="py-3 px-4">{t('fit.trainer_name', 'Trainer Name')}</th>
                <th className="py-3 px-4">{t('fit.base_fixed_salary', 'Base Fixed Salary')}</th>
                <th className="py-3 px-4">{t('fit.completed_sessions', 'Completed Sessions')}</th>
                <th className="py-3 px-4">{t('fit.rate_session', 'Rate / Session')}</th>
                <th className="py-3 px-4">{t('fit.pt_session_earnings', 'PT Session Earnings')}</th>
                <th className="py-3 px-4 text-right">{t('fit.total_net_payout', 'Total Net Payout')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {payouts.map((row) => (
                <tr key={row.trainer_id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{row.trainer_name}</td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 tabular-nums">₹{Number(row.base_salary).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">{row.completed_sessions_count} {t('fit.sessions', 'sessions')}</td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums">₹{Number(row.session_rate).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 tabular-nums font-bold">₹{Number(row.pt_session_earnings).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-extrabold text-slate-900 dark:text-white text-sm">
                    ₹{Number(row.total_monthly_payout).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden backdrop-blur-sm">
      {leaves.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
          {t('fit.no_leave_records_found', 'No leave records found.')}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none font-medium">
                <th className="py-3 px-4">{t('fit.staff_member', 'Staff Member')}</th>
                <th className="py-3 px-4">{t('fit.leave_type_2', 'Leave Type')}</th>
                <th className="py-3 px-4">{t('fit.dates', 'Dates')}</th>
                <th className="py-3 px-4">{t('fit.days', 'Days')}</th>
                <th className="py-3 px-4">{t('fit.reason', 'Reason')}</th>
                <th className="py-3 px-4">{t('fit.status', 'Status')}</th>
                {isOwnerOrManager && <th className="py-3 px-4 text-right">{t('fit.review_action', 'Review Action')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {leaves.map((l) => (
                <tr key={l.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{l.user?.name || 'Staff'}</td>
                  <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">{l.leave_type}</td>
                  <td className="py-3 px-4 tabular-nums text-slate-500 dark:text-slate-400">{l.start_date} {t('fit.to', 'to')} {l.end_date}</td>
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{l.days_count} {t('fit.days_2', 'days')}</td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{l.reason || '—'}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${
                        l.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : l.status === 'rejected'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {l.status.toUpperCase()}
                    </span>
                  </td>
                  {isOwnerOrManager && (
                    <td className="py-3 px-4 text-right">
                      {l.status === 'pending' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onReviewLeave(l.id, 'approved')}
                            className="px-2.5 py-1 bg-ak-surface border border-ak-line text-ak-ink hover:bg-ak-sunken font-bold rounded-lg transition-colors cursor-pointer text-[13px]"
                          >
                            {t('fit.approve', 'Approve')}
                          </button>
                          <button
                            onClick={() => onReviewLeave(l.id, 'rejected')}
                            className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white font-bold rounded-lg transition-colors cursor-pointer text-[13px]"
                          >
                            {t('fit.reject', 'Reject')}
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
