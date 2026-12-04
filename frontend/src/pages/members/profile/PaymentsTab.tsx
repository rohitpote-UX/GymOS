import { useTranslation } from 'react-i18next';
import type { MemberDetail } from '../types';

interface PaymentsTabProps {
  member: MemberDetail;
}

export default function PaymentsTab({ member }: PaymentsTabProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
        Member Financial Ledger & Transaction Audit
      </h4>
      <div className="bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead className="bg-slate-100/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3">{t('members.col_date', 'Date')}</th>
              <th className="py-2.5 px-3">{t('members.col_description', 'Description')}</th>
              <th className="py-2.5 px-3">{t('members.col_debit', 'Debit')}</th>
              <th className="py-2.5 px-3">{t('members.col_credit', 'Credit')}</th>
              <th className="py-2.5 px-3 text-right">{t('members.col_balance', 'Balance')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono">
            {member.ledger?.map((tx) => (
              <tr key={tx.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30">
                <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{tx.transaction_date}</td>
                <td className="py-2 px-3 text-slate-900 dark:text-white font-sans">{tx.description}</td>
                <td className="py-2 px-3 text-rose-600 dark:text-rose-400">
                  {tx.debit > 0 ? `₹${tx.debit}` : '—'}
                </td>
                <td className="py-2 px-3 text-emerald-600 dark:text-emerald-400">
                  {tx.credit > 0 ? `₹${tx.credit}` : '—'}
                </td>
                <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">
                  ₹{tx.running_balance}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
