import { useTranslation } from 'react-i18next';
import { QrCode, RotateCcw, X } from 'lucide-react';
import type { DrawerTab, MemberDetail } from './types';
import OverviewTab from './profile/OverviewTab';
import PaymentsTab from './profile/PaymentsTab';
import AttendanceTab from './profile/AttendanceTab';
import FitnessTab from './profile/FitnessTab';

interface MemberProfileProps {
  member: MemberDetail;
  drawerTab: DrawerTab;
  setDrawerTab: (tab: DrawerTab) => void;
  onClose: () => void;
  onOpenRenew: () => void;
  onOpenCollect: () => void;
  onOpenFreeze: () => void;
  onUnfreeze: (membershipId: number) => void;
  onOpenExtend: () => void;
  onOpenCancel: () => void;
}

export default function MemberProfile({
  member,
  drawerTab,
  setDrawerTab,
  onClose,
  onOpenRenew,
  onOpenCollect,
  onOpenFreeze,
  onUnfreeze,
  onOpenExtend,
  onOpenCancel,
}: MemberProfileProps) {
  const { t } = useTranslation();
  const avatarSrc = member.photo_url || member.photo_data;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex justify-end">
      <div className="bg-white dark:bg-ak-surface border-l border-slate-200 dark:border-slate-800 w-full max-w-2xl h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center font-bold text-slate-900 dark:text-white text-base overflow-hidden">
              {avatarSrc ? (
                <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                `${member.first_name[0]}${member.last_name?.[0] || ''}`
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {member.first_name} {member.last_name}
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono text-emerald-600 dark:text-emerald-400">{member.member_code}</span>
                <span>•</span>
                <span>{member.phone}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenRenew}
              className="px-3 py-1.5 bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-red-600/30 cursor-pointer"
              title={t('members.renew_membership', 'Renew Membership')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('members.renew_membership', 'Renew')}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-ak-surface border-b border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">Total Billed</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
              ₹{Number(member.total_fees_billed || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">Total Paid</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
              ₹{Number(member.total_fees_paid || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex items-center justify-between col-span-1">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">
                Outstanding Due
              </span>
              <span
                className={`font-mono font-bold text-sm ${
                  Number(member.outstanding_balance) > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                ₹{Number(member.outstanding_balance || 0).toLocaleString('en-IN')}
              </span>
            </div>
            {Number(member.outstanding_balance) > 0 && (
              <button
                onClick={onOpenCollect}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Collect Due
              </button>
            )}
          </div>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-5 text-xs font-semibold bg-slate-50 dark:bg-slate-900/30 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setDrawerTab('profile')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 ${
              drawerTab === 'profile'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('members.tab_profile', 'Profile & Trainer')}
          </button>
          <button
            onClick={() => setDrawerTab('memberships')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 ${
              drawerTab === 'memberships'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('members.tab_memberships', 'Memberships Lifecycle')}
          </button>
          <button
            onClick={() => setDrawerTab('ledger')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 ${
              drawerTab === 'ledger'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('members.tab_ledger', 'Financial Ledger')}
          </button>
          <button
            onClick={() => setDrawerTab('attendance')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 ${
              drawerTab === 'attendance'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('members.tab_attendance', 'Attendance Log')}
          </button>
          <button
            onClick={() => setDrawerTab('store')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 ${
              drawerTab === 'store'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('members.tab_store', 'Store Purchases')}
          </button>
          <button
            onClick={() => setDrawerTab('qr')}
            className={`py-3 border-b-2 transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
              drawerTab === 'qr'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            {t('members.tab_qr', 'QR Pass')}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {(drawerTab === 'profile' || drawerTab === 'memberships' || drawerTab === 'qr') && (
            <OverviewTab
              member={member}
              tab={drawerTab}
              onOpenFreeze={onOpenFreeze}
              onUnfreeze={onUnfreeze}
              onOpenExtend={onOpenExtend}
              onOpenCancel={onOpenCancel}
            />
          )}
          {drawerTab === 'ledger' && <PaymentsTab member={member} />}
          {drawerTab === 'attendance' && <AttendanceTab member={member} />}
          {drawerTab === 'store' && <FitnessTab member={member} />}
        </div>
      </div>
    </div>
  );
}
