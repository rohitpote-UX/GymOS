import { useTranslation } from 'react-i18next';
import { MessageCircle, Printer } from 'lucide-react';
import { Button, Card, SuccessTick } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, money } from '../../lib/formatters';
import { buildWaUrl } from '../../lib/whatsapp';

export interface SoldOrder {
  id: number;
  order_number: string;
  order_date?: string;
  customer_name: string;
  customer_phone: string | null;
  subtotal: string | number;
  discount_amount: string | number;
  tax_amount: string | number;
  total_amount: string | number;
  paid_amount: string | number;
  balance_due: string | number;
  payment_method: string;
  items?: Array<{ id: number; product?: { name: string } | null; quantity: number; total_amount: string | number }>;
}

/** Tick, then a small receipt to print or send on WhatsApp. */
export function SaleDone({ order, onNew, hideTick }: { order: SoldOrder; onNew: () => void; hideTick?: boolean }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = i18n.language;
  const due = Number(order.balance_due) || 0;
  const gymName = user?.gym?.name || '';

  const text = [
    gymName,
    `${t('shop.receipt', 'Receipt')} ${order.order_number}`,
    ...(order.items || []).map((it) => `${it.product?.name ?? ''} × ${it.quantity} = ${money(it.total_amount, 'en')}`),
    `${t('shop.total', 'Total')}: ${money(order.total_amount, 'en')}`,
    `${t('shop.paid', 'Paid')}: ${money(order.paid_amount, 'en')}`,
    due > 0 ? `${t('shop.balance', 'Balance')}: ${money(due, 'en')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="space-y-4">
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .ak-print-receipt, .ak-print-receipt * { visibility: visible !important; }
        .ak-print-receipt { position: fixed !important; left: 0 !important; top: 0 !important; width: 80mm !important; padding: 6mm !important; background: #fff !important; color: #000 !important; border: none !important; box-shadow: none !important; }
      }`}</style>
      {!hideTick && <SuccessTick title={t('shop.sold', 'Sold')} amount={Number(order.paid_amount) || 0} />}

      <Card variant="surface" padding="sm" className="ak-print-receipt space-y-1.5">
        <p className="ak-body font-bold text-ak-ink">{gymName}</p>
        <p className="ak-tiny text-ak-muted">
          {order.order_number}
          {order.order_date ? ` · ${formatDateTime(order.order_date, lang)}` : ''}
        </p>
        <div className="border-t border-ak-line pt-1.5 space-y-1">
          {(order.items || []).map((it) => (
            <div key={it.id} className="flex justify-between gap-2 ak-small text-ak-ink-2">
              <span className="truncate">
                {it.product?.name} × {it.quantity}
              </span>
              <span className="shrink-0">{money(it.total_amount, lang)}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-ak-line pt-1.5 space-y-0.5 ak-small">
          {Number(order.discount_amount) > 0 && (
            <Row label={t('shop.discount', 'Discount')} value={`− ${money(order.discount_amount, lang)}`} />
          )}
          {Number(order.tax_amount) > 0 && <Row label={t('shop.tax', 'Tax')} value={money(order.tax_amount, lang)} />}
          <Row label={t('shop.total', 'Total')} value={money(order.total_amount, lang)} bold />
          <Row label={t('shop.paid', 'Paid')} value={money(order.paid_amount, lang)} />
          {due > 0 && <Row label={t('shop.balance_udhar', 'Balance (udhar)')} value={money(due, lang)} bold />}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer size={18} aria-hidden="true" /> {t('shop.print', 'Print')}
        </Button>
        <Button
          variant="secondary"
          disabled={!order.customer_phone}
          onClick={() => order.customer_phone && window.open(buildWaUrl(order.customer_phone, text), '_blank', 'noopener,noreferrer')}
        >
          <MessageCircle size={18} aria-hidden="true" /> {t('shop.send_wa', 'WhatsApp')}
        </Button>
      </div>
      {!hideTick && (
        <Button size="lg" fullWidth onClick={onNew}>
          {t('shop.new_sale', 'New sale')}
        </Button>
      )}
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? 'font-bold text-ak-ink' : 'text-ak-ink-2'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
