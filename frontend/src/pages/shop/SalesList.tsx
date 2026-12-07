import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, EmptyState, Field, ListRow, MoneyField, Sheet, SkeletonRow, StatusPill } from '../../components/ui';
import { formatDateTime, money } from '../../lib/formatters';
import { SaleDone, type SoldOrder } from './SaleDone';

interface Order extends SoldOrder {
  order_date: string;
  status: string;
  payment_status: string;
}

type RefundMode = 'cash' | 'upi' | 'card' | 'bank_transfer';

/** Recent shop sales. Tap one to see the receipt or give money back. */
export function SalesList({ branchId }: { branchId: number | null }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Order | null>(null);
  const [refunding, setRefunding] = useState(false);
  const [amount, setAmount] = useState<number | ''>('');
  const [mode, setMode] = useState<RefundMode>('cash');
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/pos/orders', { params: { branch_id: branchId, per_page: 30 } });
      setOrders(res.data.orders?.data || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load]);

  const openOrder = (o: Order) => {
    setOpen(o);
    setRefunding(false);
    setAmount(Number(o.paid_amount) || 0);
    setMode(o.payment_method === 'upi' || o.payment_method === 'card' ? o.payment_method : 'cash');
    setReason('');
    setRestock(true);
  };

  const refund = async () => {
    if (!open) return;
    setBusy(true);
    try {
      await api.post(`/pos/orders/${open.id}/refund`, {
        amount: Number(amount) || 0,
        payment_mode: mode,
        reason: reason.trim(),
        restock_items: restock,
      });
      toast.success(t('shop.refund_done', 'Money given back'));
      setOpen(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-2">
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    );
  }

  if (orders.length === 0) return <EmptyState title={t('shop.no_sales', 'No sales yet')} />;

  return (
    <>
      <div className="ak-card -mx-1 px-1">
        {orders.map((o) => (
          <ListRow
            key={o.id}
            divided
            title={o.customer_name}
            subtitle={`${o.order_number} · ${formatDateTime(o.order_date, lang)}`}
            trailing={
              <div className="text-right space-y-0.5">
                <p className="ak-body font-bold text-ak-ink">{money(o.total_amount, lang)}</p>
                {o.status === 'refunded' ? (
                  <StatusPill status="frozen" label={t('shop.refunded', 'Returned')} />
                ) : Number(o.balance_due) > 0 ? (
                  <StatusPill status="due" label={t('shop.udhar', 'Udhar')} />
                ) : null}
              </div>
            }
            onClick={() => openOrder(o)}
          />
        ))}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={refunding ? t('shop.give_back', 'Give money back') : undefined}>
        {open && !refunding && (
          <div className="space-y-3">
            <SaleDone order={open} onNew={() => setOpen(null)} hideTick />
            {open.status !== 'refunded' && Number(open.paid_amount) > 0 && (
              <Button variant="ghost" fullWidth onClick={() => setRefunding(true)}>
                {t('shop.give_back', 'Give money back')}
              </Button>
            )}
          </div>
        )}
        {open && refunding && (
          <div className="space-y-3">
            <MoneyField
              label={t('shop.refund_amount', 'Amount to give back')}
              value={amount}
              onChange={setAmount}
              max={Number(open.paid_amount)}
              fullAmount={Number(open.paid_amount)}
            />
            <ChoiceChips
              label={t('shop.refund_by', 'Given back by')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'cash', label: t('shop.cash', 'Cash') },
                { value: 'upi', label: t('shop.upi', 'UPI') },
                { value: 'card', label: t('shop.card', 'Card') },
              ]}
            />
            <Field label={t('shop.reason', 'Reason')} value={reason} onChange={(e) => setReason(e.target.value)} />
            <label className="flex items-center gap-2 min-h-11 ak-small text-ak-ink-2 cursor-pointer">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="w-5 h-5 rounded" />
              <span>{t('shop.put_back', 'Put the items back in stock')}</span>
            </label>
            <Button size="lg" fullWidth variant="danger" loading={busy} disabled={!reason.trim() || !(Number(amount) > 0)} onClick={refund}>
              {t('shop.confirm_refund', 'Give back {{amount}}', { amount: money(Number(amount) || 0, lang) })}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
