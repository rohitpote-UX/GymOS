import { useTranslation } from 'react-i18next';
import { Card } from '../../../components/ui';
import { money, shortDate } from '../../../lib/formatters';
import type { MemberDetail } from '../types';

interface PaymentsTabProps {
  member: MemberDetail;
}

export default function PaymentsTab({ member }: PaymentsTabProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const breakdown = member.due_breakdown;
  const payments = member.payments || [];
  const totalPayments = member.payments_total ?? payments.length;
  const ledger = member.ledger || [];

  return (
    <div className="space-y-4">
      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.total_billed')}</span>
            <span className="ak-body font-bold text-ak-ink tabular-nums">
              {money(member.total_fees_billed || 0, lang)}
            </span>
          </div>
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.total_paid')}</span>
            <span className="ak-body font-bold text-ak-ink tabular-nums">
              {money(member.total_fees_paid || 0, lang)}
            </span>
          </div>
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.filter_due')}</span>
            <span className={['ak-body font-bold tabular-nums', Number(breakdown?.total ?? member.outstanding_balance ?? 0) > 0 ? 'text-[var(--ak-amber-pill-ink)]' : 'text-ak-ink'].join(' ')}>
              {money(breakdown?.total ?? member.outstanding_balance ?? 0, lang)}
            </span>
          </div>
        </div>

        {breakdown && (breakdown.membership > 0 || breakdown.store > 0 || breakdown.credit > 0) && (
          <div className="pt-2 border-t border-ak-line flex flex-wrap gap-x-4 gap-y-1 ak-tiny text-ak-ink-2 tabular-nums">
            {breakdown.membership > 0 && <span>{t('members.membership_dues')}: {money(breakdown.membership, lang)}</span>}
            {breakdown.store > 0 && <span>{t('members.store_dues')}: {money(breakdown.store, lang)}</span>}
            {breakdown.credit > 0 && <span>{t('members.unallocated_credit')}: {money(breakdown.credit, lang)}</span>}
          </div>
        )}
      </Card>

      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="ak-small font-semibold text-ak-muted">{t('members.tab_payments')}</h3>
          <span className="ak-tiny text-ak-muted tabular-nums">
            {t('members.all_payments', { shown: payments.length, total: totalPayments })}
          </span>
        </div>

        {payments.length === 0 ? (
          <p className="ak-small text-ak-muted">{t('members.no_payments')}</p>
        ) : (
          <div className="divide-y divide-ak-line">
            {payments.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="ak-small font-medium text-ak-ink truncate">
                    {p.payment_method.replace('_', ' ')} · <span className="font-mono ak-tiny text-ak-muted">{p.receipt_number}</span>
                  </div>
                  <div className="ak-tiny text-ak-muted tabular-nums">
                    {shortDate(p.payment_date, lang)}
                    {p.collector?.name ? ` · ${p.collector.name}` : ''}
                  </div>
                </div>
                <span className="ak-small font-bold text-ak-ink tabular-nums shrink-0">
                  {money(p.amount, lang)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {ledger.length > 0 && (
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 border-b border-ak-line">
            <h3 className="ak-small font-semibold text-ak-muted">{t('members.tab_ledger')}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left">
              <thead className="bg-ak-sunken border-b border-ak-line ak-tiny text-ak-muted">
                <tr>
                  <th className="py-2.5 px-3">{t('members.col_date')}</th>
                  <th className="py-2.5 px-3">{t('members.col_description')}</th>
                  <th className="py-2.5 px-3 text-right">{t('members.col_debit')}</th>
                  <th className="py-2.5 px-3 text-right">{t('members.col_credit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ak-line ak-tiny">
                {ledger.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2 px-3 text-ak-muted tabular-nums whitespace-nowrap">{shortDate(tx.transaction_date, lang)}</td>
                    <td className="py-2 px-3 text-ak-ink">{tx.description}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-[var(--ak-danger-pill-ink)]">
                      {Number(tx.debit) > 0 ? money(tx.debit, lang) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-[var(--ak-green-pill-ink)]">
                      {Number(tx.credit) > 0 ? money(tx.credit, lang) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
