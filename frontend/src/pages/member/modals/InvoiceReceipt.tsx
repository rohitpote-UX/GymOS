import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Sheet } from '../../../components/ui';
import type { MemberInvoice } from '../types';

interface Props {
  invoice: MemberInvoice | null;
  onClose: () => void;
}

export const InvoiceReceipt: React.FC<Props> = ({ invoice, onClose }) => {
  const { t } = useTranslation();

  return (
    <Sheet
      open={Boolean(invoice)}
      onClose={onClose}
      title={invoice?.invoice_number || ''}
      subtitle={invoice ? `Date: ${invoice.invoice_date}` : ''}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <Button variant="secondary" onClick={() => window.print()}>
            {t('ui.print_save_pdf', 'Print / Save PDF')}
          </Button>
          <Button onClick={onClose}>{t('common.close', 'Close')}</Button>
        </div>
      }
    >
      {invoice && (
        <div className="space-y-4">
          <div className="space-y-2.5 ak-small">
            <div className="flex justify-between py-2 border-b border-ak-line">
              <span className="text-ak-muted">{t('ui.plan_item', 'Plan / Item')}</span>
              <span className="font-semibold text-ak-ink">
                {invoice.membership?.plan?.name || 'Gym Membership'}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-ak-line">
              <span className="text-ak-muted">{t('ui.original_fee', 'Original Fee')}</span>
              <span className="tabular-nums text-ak-ink">
                ₹{Number(invoice.original_amount).toLocaleString('en-IN')}
              </span>
            </div>
            {Number(invoice.discount_amount) > 0 && (
              <div className="flex justify-between py-2 border-b border-ak-line text-ak-green">
                <span>{t('ui.discount', 'Discount')}</span>
                <span className="tabular-nums font-semibold">
                  -₹{Number(invoice.discount_amount).toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <div className="flex justify-between py-2 border-b border-ak-line font-semibold">
              <span className="text-ak-ink">{t('ui.net_payable', 'Net Payable')}</span>
              <span className="tabular-nums text-ak-ink">
                ₹{Number(invoice.final_amount).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-ak-line text-ak-green">
              <span className="font-semibold">{t('ui.total_paid', 'Total Paid')}</span>
              <span className="tabular-nums font-semibold">
                ₹{Number(invoice.paid_amount).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between py-2.5 px-3 rounded-xl bg-ak-red-tint">
              <span className="font-semibold text-ak-red">{t('ui.balance_due', 'Balance Due')}</span>
              <span className="tabular-nums font-bold text-ak-red">
                ₹{Number(invoice.balance_due).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {invoice.allocations && invoice.allocations.length > 0 && (
            <div className="space-y-2">
              <h4 className="ak-small font-semibold text-ak-muted">{t('ui.payments', 'Payments')}</h4>
              <div className="space-y-1.5">
                {invoice.allocations.map((alloc) => (
                  <div
                    key={alloc.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ak-sunken border border-ak-line ak-small"
                  >
                    <div className="min-w-0">
                      {alloc.payment?.receipt_number ? (
                        <Link
                          to={`/r/${encodeURIComponent(alloc.payment.receipt_number)}`}
                          className="font-mono font-semibold text-ak-red hover:underline"
                        >
                          {alloc.payment.receipt_number}
                        </Link>
                      ) : (
                        <span className="font-mono font-semibold text-ak-ink">{t('ui.receipt', 'RECEIPT')}</span>
                      )}
                      <span className="text-ak-muted ml-2">
                        ({alloc.payment?.payment_method || 'Cash'})
                      </span>
                    </div>
                    <span className="tabular-nums font-semibold text-ak-green shrink-0">
                      ₹{Number(alloc.amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
};

export default InvoiceReceipt;
