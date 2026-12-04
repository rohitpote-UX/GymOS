import { useTranslation } from 'react-i18next';
import type { MemberDetail } from '../types';

interface AttendanceTabProps {
  member: MemberDetail;
}

export default function AttendanceTab({ member }: AttendanceTabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
        Recent Check-in Records
      </h4>
      <div className="bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead className="bg-slate-100/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3">{t('members.col_check_in', 'Check-in Time')}</th>
              <th className="py-2.5 px-3">{t('members.col_method', 'Method')}</th>
              <th className="py-2.5 px-3 text-right">{t('members.col_check_out', 'Check-out Time')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono">
            {member.attendance?.map((att) => (
              <tr key={att.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30">
                <td className="py-2 px-3 text-emerald-600 dark:text-emerald-400">{att.check_in_at}</td>
                <td className="py-2 px-3 capitalize font-sans text-slate-700 dark:text-slate-300">
                  {att.method.replace('_', ' ')}
                </td>
                <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                  {att.check_out_at || 'Inside'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
