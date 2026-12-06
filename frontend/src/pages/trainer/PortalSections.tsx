import React from 'react';
import { CheckCircle2, Clock, Dumbbell, Scale, Users, Utensils } from 'lucide-react';
import type { AssignedMember, PtSessionItem } from './types';

interface Props {
  sessions: PtSessionItem[];
  members: AssignedMember[];
  onCompleteSession: (sess: PtSessionItem) => void;
  onOpenWorkout: (m: AssignedMember) => void;
  onOpenDiet: (m: AssignedMember) => void;
  onOpenProgress: (m: AssignedMember) => void;
}

export const PortalSections: React.FC<Props> = ({
  sessions,
  members,
  onCompleteSession,
  onOpenWorkout,
  onOpenDiet,
  onOpenProgress,
}) => {
  return (
    <>
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Personal Training Schedule</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Log workout execution and client feedback</p>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs">No scheduled PT sessions for today.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Member</th>
                  <th className="py-2.5 px-3">Scheduled Time</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Notes</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                {sessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {sess.member ? `${sess.member.first_name} ${sess.member.last_name || ''}` : 'Member'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {sess.member?.member_code} • {sess.member?.phone}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 tabular-nums">
                      {new Date(sess.scheduled_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                          sess.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {sess.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400 text-[11px] max-w-xs truncate">
                      {sess.notes || '—'}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {sess.status !== 'completed' ? (
                        <button
                          onClick={() => onCompleteSession(sess)}
                          className="px-3 py-1 rounded-lg bg-ak-surface border border-ak-line hover:bg-ak-sunken text-ak-ink text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Mark Complete
                        </button>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Assigned Athletes & Members</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Directly assign workouts & log biometric progress</p>
          </div>
        </div>

        {members.length === 0 ? (
          <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs">No members currently assigned to you.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((m) => (
              <div
                key={m.id}
                className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{m.member_code}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 capitalize">
                      {m.status}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {m.first_name} {m.last_name}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.phone}</p>
                  <div className="mt-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                    <span className="text-slate-500 dark:text-slate-400">Plan:</span>{' '}
                    <strong>{m.active_membership?.plan?.name || 'Standard Package'}</strong>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onOpenWorkout(m)}
                    className="flex-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Dumbbell className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    <span>Workout</span>
                  </button>
                  <button
                    onClick={() => onOpenDiet(m)}
                    className="flex-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Utensils className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Diet</span>
                  </button>
                  <button
                    onClick={() => onOpenProgress(m)}
                    className="flex-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Metrics</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
