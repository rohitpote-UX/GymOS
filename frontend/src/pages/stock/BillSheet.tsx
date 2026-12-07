import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, IconButton, MoneyField, Sheet } from '../../components/ui';
import { money } from '../../lib/formatters';
import type { SupplierRow } from './SupplierSheet';

interface ProductLite {
  id: number;
  name: string;
  cost_price: string | number;
}

interface Line {
  productId: number | '';
  qty: string;
  cost: number | '';
  expiry: string;
}

const newLine = (): Line => ({ productId: '', qty: '1', cost: '', expiry: '' });

/** A supplier bill with many products at once (stock goes up, you owe the rest). */
export function BillSheet({
  open,
  suppliers,
  branchId,
  onClose,
  onSaved,
}: {
  open: boolean;
  suppliers: SupplierRow[];
  branchId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [products, setProducts] = useState<ProductLite[]>([]);
  const [supplierId, setSupplierId] = useState<number>(0);
  const [billNo, setBillNo] = useState('');
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [paid, setPaid] = useState<number | ''>(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSupplierId(suppliers[0]?.id ?? 0);
    setBillNo('');
    setLines([newLine()]);
    setPaid(0);
    api
      .get('/products', { params: { per_page: 200, branch_id: branchId } })
      .then((res) => setProducts(res.data.products?.data || []))
      .catch(() => setProducts([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const total = lines.reduce((s, l) => s + (parseInt(l.qty, 10) || 0) * (Number(l.cost) || 0), 0);
  const ready = supplierId > 0 && lines.every((l) => l.productId !== '' && parseInt(l.qty, 10) > 0);

  const setLine = (i: number, patch: Partial<Line>) => setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const save = async () => {
    setBusy(true);
    try {
      await api.post('/purchase-invoices', {
        supplier_id: supplierId,
        branch_id: branchId,
        invoice_number: billNo.trim() || null,
        paid_amount: Number(paid) || 0,
        payment_mode: 'cash',
        items: lines.map((l) => ({
          product_id: l.productId,
          quantity: parseInt(l.qty, 10),
          unit_cost: Number(l.cost) || 0,
          tax_percent: 0,
          expiry_date: l.expiry || null,
        })),
      });
      toast.success(t('stock.bill_saved', 'Bill saved. Stock added.'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('stock.new_bill', 'New supplier bill')}>
      <div className="space-y-4">
        {suppliers.length === 0 ? (
          <p className="ak-small text-ak-muted">{t('stock.add_supplier_first', 'Add a supplier first.')}</p>
        ) : (
          <ChoiceChips
            label={t('stock.from', 'Bought from')}
            value={supplierId}
            onChange={setSupplierId}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          />
        )}
        <Field label={t('stock.bill_no', 'Bill number (optional)')} value={billNo} onChange={(e) => setBillNo(e.target.value)} />

        {lines.map((l, i) => (
          <div key={i} className="rounded-2xl border border-ak-line p-3 space-y-2">
            <div className="flex items-center gap-2">
              <label className="flex-1 min-w-0">
                <span className="sr-only">{t('stock.product', 'Product')}</span>
                <select
                  value={l.productId}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : '';
                    const p = products.find((x) => x.id === id);
                    setLine(i, { productId: id, cost: p ? Number(p.cost_price) : l.cost });
                  }}
                  className="w-full h-11 rounded-xl border border-ak-line bg-ak-surface px-3 ak-body text-ak-ink"
                >
                  <option value="">{t('stock.pick_product', 'Pick product')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {lines.length > 1 && (
                <IconButton
                  variant="ghost"
                  label={t('stock.remove_line', 'Remove')}
                  icon={<Trash2 size={18} />}
                  onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field
                label={t('stock.how_many', 'How many')}
                inputMode="numeric"
                value={l.qty}
                onChange={(e) => setLine(i, { qty: e.target.value.replace(/\D/g, '') })}
              />
              <MoneyField label={t('stock.cost_each', 'Cost of one')} value={l.cost} onChange={(v) => setLine(i, { cost: v })} />
            </div>
            <Field
              label={t('stock.expiry_optional', 'Expiry date (if any)')}
              type="date"
              value={l.expiry}
              onChange={(e) => setLine(i, { expiry: e.target.value })}
            />
          </div>
        ))}
        <Button variant="secondary" fullWidth onClick={() => setLines([...lines, newLine()])}>
          {t('stock.add_line', '+ Another product')}
        </Button>

        <MoneyField label={t('stock.paid_now_supplier', 'Paid now')} value={paid} onChange={setPaid} fullAmount={total} max={total} />
        <p className="ak-body font-semibold text-ak-ink">
          {t('stock.bill_total', 'Bill: {{amount}}', { amount: money(total, lang) })}
          {total - (Number(paid) || 0) > 0 &&
            ` · ${t('stock.owe_after', 'You will owe {{amount}}', { amount: money(total - (Number(paid) || 0), lang) })}`}
        </p>
        <Button size="lg" fullWidth loading={busy} disabled={!ready} onClick={save}>
          {t('stock.save_bill', 'Save bill')}
        </Button>
      </div>
    </Sheet>
  );
}
