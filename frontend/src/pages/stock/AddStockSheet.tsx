import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, IconButton, MoneyField, Sheet } from '../../components/ui';
import { money } from '../../lib/formatters';
import { qtyOf, type Stock, type StockProduct } from './useStock';

type Way = 'bought' | 'fix';
type FixReason = 'audit_count' | 'damaged' | 'expired' | 'supplier_return';

interface Props {
  product: StockProduct | null;
  stock: Stock;
  onClose: () => void;
}

/** "+" on a product: bought from a supplier (makes a purchase bill) or fix the count. */
export function AddStockSheet({ product, stock, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [way, setWay] = useState<Way>('bought');
  const [qty, setQty] = useState(1);
  const [cost, setCost] = useState<number | ''>('');
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [newSupplier, setNewSupplier] = useState({ name: '', phone: '' });
  const [paidNow, setPaidNow] = useState(true);
  const [expiry, setExpiry] = useState('');
  const [reason, setReason] = useState<FixReason>('audit_count');
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!product) return;
    setWay('bought');
    setQty(1);
    setCost(Number(product.cost_price) || '');
    setSupplierId(product.default_supplier?.id ?? null);
    setNewSupplier({ name: '', phone: '' });
    setExpiry('');
    setNote('');
    setDirection('add');
    if (stock.suppliers.length === 0) stock.loadSuppliers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  if (!product) return null;
  const addingNew = supplierId === -1;
  const total = (Number(cost) || 0) * qty;

  const save = async () => {
    setBusy(true);
    try {
      if (way === 'bought') {
        let sid = supplierId;
        if (addingNew) {
          const res = await api.post('/suppliers', { name: newSupplier.name.trim(), phone: newSupplier.phone.trim() });
          sid = res.data.supplier.id;
          stock.loadSuppliers();
        }
        await api.post('/purchase-invoices', {
          supplier_id: sid,
          branch_id: stock.branchId,
          paid_amount: paidNow ? total : 0,
          payment_mode: 'cash',
          items: [{ product_id: product.id, quantity: qty, unit_cost: Number(cost) || 0, tax_percent: 0, expiry_date: expiry || null }],
        });
      } else {
        await api.post('/inventory/adjust', {
          product_id: product.id,
          branch_id: stock.branchId,
          adjustment_type: reason,
          quantity_change: direction === 'add' ? qty : -qty,
          notes: note.trim() || t(`stock.reason_${reason}`),
        });
      }
      toast.success(t('stock.saved_n', '{{name}}: stock updated', { name: product.name }));
      stock.reload();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const canSave =
    qty > 0 &&
    (way === 'fix'
      ? direction === 'add' || qty <= qtyOf(product)
      : (supplierId !== null && !addingNew) || (addingNew && newSupplier.name.trim() && newSupplier.phone.trim().length >= 10));

  return (
    <Sheet open onClose={onClose} title={product.name} subtitle={t('stock.now_have', 'Now in stock: {{count}}', { count: qtyOf(product) })}>
      <div className="space-y-4">
        <ChoiceChips
          label={t('stock.how', 'How')}
          value={way}
          onChange={setWay}
          options={[
            { value: 'bought', label: t('stock.bought', 'Bought new stock') },
            { value: 'fix', label: t('stock.fix_count', 'Fix the count') },
          ]}
        />

        {way === 'fix' && (
          <ChoiceChips
            label={t('stock.direction', 'Add or remove')}
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'add', label: t('stock.add', 'Add') },
              { value: 'remove', label: t('stock.remove', 'Remove') },
            ]}
          />
        )}

        <div className="flex items-center justify-between gap-3">
          <span className="ak-body font-semibold text-ak-ink-2">{t('stock.how_many', 'How many')}</span>
          <div className="flex items-center gap-2">
            <IconButton
              variant="surface"
              label={t('shop.less', 'One less')}
              icon={<Minus size={18} />}
              onClick={() => setQty(Math.max(1, qty - 1))}
            />
            <input
              aria-label={t('stock.how_many', 'How many')}
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(Math.max(0, parseInt(e.target.value.replace(/\D/g, '') || '0', 10)))}
              className="w-16 h-11 text-center rounded-xl border border-ak-line bg-ak-surface text-lg font-bold text-ak-ink"
            />
            <IconButton variant="surface" label={t('shop.more', 'One more')} icon={<Plus size={18} />} onClick={() => setQty(qty + 1)} />
          </div>
        </div>

        {way === 'bought' ? (
          <>
            <div className="space-y-1.5">
              <p className="ak-small font-semibold text-ak-ink-2">{t('stock.from', 'Bought from')}</p>
              <ChoiceChips
                label={t('stock.from', 'Bought from')}
                value={supplierId ?? 0}
                onChange={(v) => setSupplierId(v)}
                options={[
                  ...stock.suppliers.map((s) => ({ value: s.id, label: s.name })),
                  { value: -1, label: t('stock.new_supplier', '+ New supplier') },
                ]}
              />
            </div>
            {addingNew && (
              <div className="grid grid-cols-2 gap-2">
                <Field
                  label={t('stock.supplier_name', 'Supplier name')}
                  value={newSupplier.name}
                  onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                />
                <Field
                  label={t('stock.supplier_phone', 'Phone')}
                  inputMode="numeric"
                  value={newSupplier.phone}
                  onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value.replace(/[^\d+]/g, '').slice(0, 13) })}
                />
              </div>
            )}
            <MoneyField label={t('stock.cost_each', 'Cost of one')} value={cost} onChange={setCost} />
            <Field
              label={t('stock.expiry_optional', 'Expiry date (if any)')}
              type="date"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            />
            <ChoiceChips
              label={t('stock.paid_supplier', 'Paid the supplier?')}
              value={paidNow ? 'yes' : 'no'}
              onChange={(v) => setPaidNow(v === 'yes')}
              options={[
                { value: 'yes', label: t('stock.paid_yes', 'Paid now') },
                { value: 'no', label: t('stock.paid_no', 'Pay later') },
              ]}
            />
            <p className="ak-small text-ak-muted">{t('stock.bill_total', 'Bill: {{amount}}', { amount: money(total, lang) })}</p>
          </>
        ) : (
          <>
            <ChoiceChips
              label={t('stock.why', 'Why')}
              value={reason}
              onChange={setReason}
              options={(['audit_count', 'damaged', 'expired', 'supplier_return'] as FixReason[]).map((r) => ({
                value: r,
                label: t(`stock.reason_${r}`),
              }))}
            />
            <Field label={t('stock.note_optional', 'Note (optional)')} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}

        <Button size="lg" fullWidth loading={busy} disabled={!canSave} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}
