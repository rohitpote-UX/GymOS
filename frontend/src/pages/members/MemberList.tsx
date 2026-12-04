import { useTranslation } from 'react-i18next';
import { Plus, Users } from 'lucide-react';
import MemberRow from './MemberRow';
import type { Member } from './types';

interface MemberListProps {
  members: Member[];
  onSelectMember: (id: number) => void;
  onSendWelcome: (member: Member) => void;
  onOpenAddModal: () => void;
}

export default function MemberList({
  members,
  onSelectMember,
  onSendWelcome,
  onOpenAddModal,
}: MemberListProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      {members.length > 0 ? (
        <>
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800/70">
            {members.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                variant="mobile"
                onSelect={onSelectMember}
                onSendWelcome={onSendWelcome}
              />
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">{t('members.full_name', 'Member')}</th>
                  <th className="py-3.5 px-4">{t('auth.phone', 'Contact')}</th>
                  <th className="py-3.5 px-4">{t('members.assigned_trainer', 'Trainer')}</th>
                  <th className="py-3.5 px-4">{t('members.plan', 'Active Plan')}</th>
                  <th className="py-3.5 px-4">{t('members.expires_on', 'Expiry Date')}</th>
                  <th className="py-3.5 px-4">{t('members.balance', 'Outstanding Due')}</th>
                  <th className="py-3.5 px-4">{t('common.status', 'Status')}</th>
                  <th className="py-3.5 px-4 text-right">{t('common.actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-800 dark:text-slate-200">
                {members.map((m) => (
                  <MemberRow
                    key={m.id}
                    member={m}
                    variant="desktop"
                    onSelect={onSelectMember}
                    onSendWelcome={onSendWelcome}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="py-16 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
          <div className="max-w-md">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t('members.empty_title', 'No members added yet')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {t('members.empty_desc', 'Start by registering your first gym member with their mobile number and plan.')}
            </p>
          </div>
          <button
            onClick={onOpenAddModal}
            className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-red-600/30 cursor-pointer mt-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t('members.add_member', 'Add First Member')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
