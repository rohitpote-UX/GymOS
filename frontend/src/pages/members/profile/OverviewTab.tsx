import { Clock, Dumbbell, PauseCircle, PlayCircle, QrCode, XCircle } from 'lucide-react';
import type { DrawerTab, MemberDetail } from '../types';

interface OverviewTabProps {
  member: MemberDetail;
  tab: Extract<DrawerTab, 'profile' | 'memberships' | 'qr'>;
  onOpenFreeze: () => void;
  onUnfreeze: (membershipId: number) => void;
  onOpenExtend: () => void;
  onOpenCancel: () => void;
}

export default function OverviewTab({
  member,
  tab,
  onOpenFreeze,
  onUnfreeze,
  onOpenExtend,
  onOpenCancel,
}: OverviewTabProps) {
  if (tab === 'qr') {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 text-center">
        <div className="w-48 h-48 bg-white p-4 rounded-2xl shadow-xl flex items-center justify-center">
          <div className="border-4 border-slate-200 dark:border-slate-950 p-3 rounded-lg text-slate-950 font-mono text-center">
            <QrCode className="w-28 h-28 mx-auto" />
            <div className="text-[10px] font-bold mt-1 tracking-widest">{member.member_code}</div>
          </div>
        </div>
        <div>
          <h4 className="font-bold text-slate-900 dark:text-white text-base">
            {member.first_name} {member.last_name}
          </h4>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-mono">{member.member_code}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Scan this digital pass at the front desk for instant automated check-in.
          </p>
        </div>
      </div>
    );
  }

  if (tab === 'memberships') {
    return (
      <div className="space-y-4">
        {member.memberships?.map((sub) => {
          const isActive = sub.status === 'active';
          const isFrozen = sub.status === 'frozen';
          return (
            <div
              key={sub.id}
              className="bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {sub.plan?.name || 'Membership'}
                  </h4>
                  <p className="text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    {sub.start_date} to {sub.end_date}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    isFrozen
                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30'
                      : isActive
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {sub.status.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-200 dark:border-slate-800/80 font-mono text-[11px]">
                <div>
                  Price: <strong className="text-slate-900 dark:text-white">₹{sub.final_price}</strong>
                </div>
                <div>
                  Paid: <strong className="text-emerald-600 dark:text-emerald-400">₹{sub.price_paid}</strong>
                </div>
                <div>
                  Due:{' '}
                  <strong className={sub.balance_due > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}>
                    ₹{sub.balance_due}
                  </strong>
                </div>
              </div>

              {(isActive || isFrozen) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {isActive && (
                    <button
                      onClick={onOpenFreeze}
                      className="px-3 py-1.5 bg-blue-500/15 hover:bg-blue-500/25 text-blue-600 dark:text-blue-400 font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      Freeze
                    </button>
                  )}
                  {isFrozen && (
                    <button
                      onClick={() => onUnfreeze(sub.id)}
                      className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      Unfreeze & Resume
                    </button>
                  )}
                  <button
                    onClick={onOpenExtend}
                    className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Extend Days
                  </button>
                  <button
                    onClick={onOpenCancel}
                    className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition-colors ml-auto"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel & Refund
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <h4 className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider">
          Contact & Personal Details
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Email</span>
            <span className="text-slate-900 dark:text-white font-medium">{member.email || 'None'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Phone</span>
            <span className="text-slate-900 dark:text-white font-mono">{member.phone}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Gender</span>
            <span className="text-slate-900 dark:text-white capitalize">{member.gender || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Joined Date</span>
            <span className="text-slate-900 dark:text-white font-mono">{member.joined_date || '—'}</span>
          </div>
        </div>
      </div>

      <div className="bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <h4 className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider">
          Assigned Personal Trainer
        </h4>
        {member.trainer ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{member.trainer.name}</div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                {member.trainer.specialization || 'Fitness Coach'}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-slate-500 dark:text-slate-400 italic">No trainer assigned.</p>
        )}
      </div>
    </div>
  );
}
