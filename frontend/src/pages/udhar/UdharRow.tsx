import React from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Receipt } from 'lucide-react';
import { formatDate, money } from '../../lib/formatters';
import { Button, StatusPill } from '../../components/ui';
import type { UdharInvoice } from './useUdhar';

interface Props {
  invoice: UdharInvoice;
  reminding: boolean;
  onTakeFee: (invoice: UdharInvoice) => void;
  onRemind: (invoice: UdharInvoice) => void;
  onSelect: (invoice: UdharInvoice) => void;
}

export const UdharRow: React.FC<Props> = ({
  invoice,
  reminding,
  onTakeFee,
  onRemind,
  onSelect,
}) => {
  const { t, i18n } = useTranslation();
  const memberName = invoice.member
    ? `${invoice.member.first_name} ${invoice.member.last_name || ''}`.trim()
    : 'Member';
  const daysLate = Number(invoice.days_overdue || 0);
  const planName = invoice.membership?.plan?.name || invoice.invoice_number;

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-ak-sunken/50 transition-colors">
      <button
        type="button"
        onClick={() => onSelect(invoice)}
        className="flex-1 min-w-0 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="ak-body font-semibold text-ak-ink truncate">{memberName}</span>
          {daysLate > 0 ? (
            <StatusPill
              status="expired"
              label={t('udhar.late_by_days', '{{days}}d late', { days: daysLate })}
            />
          ) : (
            <StatusPill
              status="due"
              label={formatDate(invoice.due_date, i18n.language)}
            />
          )}
        </div>
        <div className="ak-small text-ak-muted mt-0.5 truncate">
          {planName} · {invoice.member?.phone || invoice.invoice_number}
        </div>
      </button>

      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
        <div className="text-left sm:text-right mr-1">
          <div className="ak-h3 font-bold text-ak-ink tabular-nums">
            {money(invoice.balance_due, i18n.language)}
          </div>
          {Number(invoice.paid_amount) > 0 && (
            <div className="ak-tiny text-ak-muted tabular-nums">
              {t('counter.paid_label', 'Paid')} {money(invoice.paid_amount, i18n.language)}
            </div>
          )}
        </div>

        <Button
          size="sm"
          variant="secondary"
          disabled={!invoice.member?.phone || reminding}
          loading={reminding}
          icon={<MessageCircle className="w-4 h-4" />}
          onClick={() => onRemind(invoice)}
        >
          {t('udhar.remind', 'Remind')}
        </Button>
        <Button
          size="sm"
          variant="primary"
          icon={<Receipt className="w-4 h-4" />}
          onClick={() => onTakeFee(invoice)}
        >
          {t('money.take_fee', 'Take fee')}
        </Button>
      </div>
    </div>
  );
};

export default UdharRow;
