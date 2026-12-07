import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { CreditCard, ExternalLink, Receipt, RefreshCw, ShieldCheck } from 'lucide-react';
import { upiLink } from '../../lib/upi';
import { Button, Card, ListRow, SkeletonCard, StatusPill } from '../../components/ui';
import type { BootstrapProfile, MemberInvoice, PaymentRecord } from './types';

interface Props {
  profile: BootstrapProfile;
  invoices: MemberInvoice[] | null;
  payments: PaymentRecord[] | null;
  onlinePayAvailable: boolean;
  payingInvoiceId: number | null;
  onEnsureLoaded: () => void;
  onPayOnline: (invoice: MemberInvoice) => void;
  onSelectInvoice: (invoice: MemberInvoice) => void;
  onOpenRenew: () => void;
}

export const PayTab: React.FC<Props> = ({
  profile,
  invoices,
  payments,
  onlinePayAvailable,
  payingInvoiceId,
  onEnsureLoaded,
  onPayOnline,
  onSelectInvoice,
  onOpenRenew,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    onEnsureLoaded();
  }, [onEnsureLoaded]);

  const firstDueInvoice = (invoices || []).find((inv) => Number(inv.balance_due) > 0);
  const upiIntentUrl =
    profile.upi_id && profile.due > 0
      ? upiLink({
          pa: profile.upi_id,
          pn: profile.upi_payee_name || profile.gym_name || 'Gym',
          am: profile.due,
          tn: `Fee ${profile.member_code}`,
        })
      : null;

  return (
    <div className="space-y-4">
      {/* Balance Due Summary */}
      {profile.due > 0 ? (
        <Card variant="hero" padding="md" className="space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="ak-small text-ak-muted block">
                {t('member_app.total_due', 'Total Due')}
              </span>
              <h2 className="text-3xl font-bold tabular-nums text-ak-ink mt-0.5">
                ₹{Number(profile.due).toLocaleString('en-IN')}
              </h2>
              {(profile.due_breakdown.membership > 0 || profile.due_breakdown.store > 0) && (
                <p className="ak-small text-ak-ink-2 tabular-nums mt-1">
                  {profile.due_breakdown.membership > 0 &&
                    `${t('member_app.membership_due', 'Membership Fee')}: ₹${profile.due_breakdown.membership.toLocaleString('en-IN')}`}
                  {profile.due_breakdown.membership > 0 && profile.due_breakdown.store > 0 && ' · '}
                  {profile.due_breakdown.store > 0 &&
                    `${t('member_app.store_due', 'Store & Items')}: ₹${profile.due_breakdown.store.toLocaleString('en-IN')}`}
                </p>
              )}
            </div>
            <Button variant="secondary" size="sm" onClick={onOpenRenew} icon={<RefreshCw className="w-4 h-4" />}>
              {t('member_app.ask_to_renew', 'Ask to renew')}
            </Button>
          </div>

          {onlinePayAvailable && firstDueInvoice && (
            <Button
              size="lg"
              fullWidth
              loading={payingInvoiceId === firstDueInvoice.id}
              onClick={() => onPayOnline(firstDueInvoice)}
              icon={<CreditCard className="w-4 h-4" />}
            >
              {t('member_portal.pay_dues_amount', {
                amount: Number(profile.due).toLocaleString('en-IN'),
                defaultValue: `Pay Dues (₹${Number(profile.due).toLocaleString('en-IN')})`,
              })}
            </Button>
          )}
        </Card>
      ) : (
        <Card variant="surface" padding="md" className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ak-green-tint text-ak-green flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="ak-body font-semibold text-ak-ink">{t('ui.all_dues_cleared', 'All Dues Cleared')}</h3>
              <p className="ak-small text-ak-muted">{t('ui.0_balance_remaining', '₹0 balance remaining')}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={onOpenRenew} icon={<RefreshCw className="w-4 h-4" />}>
            {t('member_app.ask_to_renew', 'Ask to renew')}
          </Button>
        </Card>
      )}

      {/* UPI QR Card */}
      {upiIntentUrl && profile.upi_id && (
        <Card variant="surface" padding="md" className="text-center space-y-3">
          <h3 className="ak-body font-semibold text-ak-ink">
            {t('member_app.pay_via_upi', 'Pay via UPI')}
          </h3>
          <div className="inline-block p-3 rounded-2xl bg-white border border-ak-line">
            <QRCodeSVG value={upiIntentUrl} size={172} level="M" includeMargin={false} />
          </div>
          <p className="font-mono ak-small text-ak-ink-2">{profile.upi_id}</p>
          <a href={upiIntentUrl} className="block">
            <Button variant="secondary" fullWidth icon={<ExternalLink className="w-4 h-4" />}>
              {t('member_app.open_upi_app', 'Open UPI App')}
            </Button>
          </a>
          <p className="ak-small text-ak-muted">
            {t(
              'member_app.after_paying_screenshot',
              'After paying, show the screenshot at the desk'
            )}
          </p>
        </Card>
      )}

      {/* Invoices List */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex items-center gap-2">
          <Receipt className="w-4 h-4 text-ak-red" />
          <h3 className="ak-body font-semibold text-ak-ink">{t('ui.invoices', 'Invoices')}</h3>
        </div>

        {invoices === null ? (
          <SkeletonCard />
        ) : invoices.length === 0 ? (
          <p className="ak-small text-ak-muted py-2">{t('ui.no_invoices_yet', 'No invoices yet.')}</p>
        ) : (
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {invoices.map((inv) => {
              const st = inv.effective_status || inv.status;
              const hasDue = Number(inv.balance_due) > 0;
              return (
                <ListRow
                  key={inv.id}
                  title={<span className="font-mono">{inv.invoice_number}</span>}
                  subtitle={`${inv.invoice_date} · ${inv.membership?.plan?.name || 'Membership'}`}
                  meta={
                    <span className="tabular-nums">
                      {t('ui.total', 'Total ₹')}{Number(inv.final_amount).toLocaleString('en-IN')}
                      {hasDue ? ` · Due ₹${Number(inv.balance_due).toLocaleString('en-IN')}` : ''}
                    </span>
                  }
                  trailing={
                    <div className="flex items-center gap-2">
                      <StatusPill
                        status={st === 'paid' ? 'paid' : st === 'overdue' ? 'expired' : 'due'}
                        label={hasDue ? 'Due' : 'Paid'}
                      />
                      {hasDue && onlinePayAvailable && (
                        <Button
                          size="sm"
                          loading={payingInvoiceId === inv.id}
                          onClick={() => onPayOnline(inv)}
                        >
                          {t('member_app.pay_now', 'Pay Now')}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => onSelectInvoice(inv)}>
                        {t('ui.bill', 'Bill')}
                      </Button>
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </Card>

      {/* Public Receipt Links */}
      {payments && payments.length > 0 && (
        <Card variant="surface" padding="md" className="space-y-3">
          <h3 className="ak-body font-semibold text-ak-ink">
            {t('member_app.receipts_history', 'Payment Receipts')}
          </h3>
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {payments.slice(0, 10).map((pay) => (
              <ListRow
                key={pay.id}
                title={<span className="font-mono">{pay.receipt_number}</span>}
                subtitle={`${pay.payment_date} · ${pay.payment_method}`}
                trailing={
                  <div className="flex items-center gap-2">
                    <span className="ak-small font-semibold text-ak-green tabular-nums">
                      ₹{Number(pay.amount).toLocaleString('en-IN')}
                    </span>
                    <Link to={`/r/${encodeURIComponent(pay.receipt_number)}`}>
                      <Button size="sm" variant="secondary">
                        {t('member_app.view_receipt', 'Receipt')}
                      </Button>
                    </Link>
                  </div>
                }
              />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default PayTab;
