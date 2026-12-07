import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, EmptyState, Field, ListRow, PageHeader, Sheet, SkeletonRow, StatusPill, Tabs } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDate, money, phoneDisplay } from '../../lib/formatters';
import { BillSheet } from './BillSheet';
import { SupplierSheet, type SupplierRow } from './SupplierSheet';

interface Bill {
  id: number;
  invoice_number: string;
  invoice_date: string;
  total_amount: string | number;
  paid_amount: string | number;
  supplier?: { name: string } | null;
  items?: Array<{ id: number; product?: { name: string } | null; quantity: number; total_amount: string | number }>;
}

/** Suppliers & bills: who you buy from, what you owe, the bills. */
export default function SuppliersPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { activeBranchId } = useAuth();
  const [tab, setTab] = useState<'suppliers' | 'bills'>('suppliers');
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<SupplierRow | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const [newBill, setNewBill] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', gstin: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([
        api.get('/suppliers', { params: { per_page: 100 } }),
        api.get('/purchase-invoices', { params: { branch_id: activeBranchId, per_page: 30 } }),
      ]);
      setSuppliers(s.data.suppliers?.data || []);
      setBills(b.data.invoices?.data || []);
    } catch {
      setSuppliers([]);
      setBills([]);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  const owed = suppliers.reduce((s, x) => s + (Number(x.outstanding_balance) || 0), 0);

  const addSupplier = async () => {
    setBusy(true);
    try {
      await api.post('/suppliers', { name: form.name.trim(), phone: form.phone.trim(), gstin: form.gstin.trim() || null });
      toast.success(t('stock.supplier_added', 'Supplier added'));
      setAdding(false);
      setForm({ name: '', phone: '', gstin: '' });
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full min-w-0 max-w-3xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('stock.suppliers_bills', 'Suppliers & bills')}
        subtitle={owed > 0 ? t('stock.total_owe', 'You owe {{amount}} in all', { amount: money(owed, lang) }) : undefined}
        backTo="/inventory"
        action={
          <Button size="sm" onClick={() => (tab === 'bills' ? setNewBill(true) : setAdding(true))}>
            <Plus size={18} aria-hidden="true" /> {tab === 'bills' ? t('stock.bill', 'Bill') : t('stock.supplier', 'Supplier')}
          </Button>
        }
      />
      <Tabs
        ariaLabel={t('stock.suppliers_bills', 'Suppliers & bills')}
        value={tab}
        onChange={setTab}
        items={[
          { value: 'suppliers', label: t('stock.suppliers', 'Suppliers') },
          { value: 'bills', label: t('stock.bills', 'Bills') },
        ]}
      />

      {loading ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : tab === 'suppliers' ? (
        suppliers.length === 0 ? (
          <EmptyState
            title={t('stock.no_suppliers', 'No suppliers yet')}
            actionLabel={t('stock.supplier', 'Supplier')}
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="ak-card -mx-1 px-1">
            {suppliers.map((s) => (
              <ListRow
                key={s.id}
                divided
                chevron
                title={s.name}
                subtitle={phoneDisplay(s.phone)}
                trailing={
                  Number(s.outstanding_balance) > 0 ? <StatusPill status="due" label={money(s.outstanding_balance, lang)} /> : undefined
                }
                onClick={() => setOpen(s)}
              />
            ))}
          </div>
        )
      ) : bills.length === 0 ? (
        <EmptyState title={t('stock.no_bills', 'No bills yet')} />
      ) : (
        <div className="ak-card -mx-1 px-1">
          {bills.map((b) => (
            <ListRow
              key={b.id}
              divided
              title={b.supplier?.name ?? b.invoice_number}
              subtitle={`${b.invoice_number} · ${formatDate(b.invoice_date, lang)}`}
              trailing={<span className="ak-body font-bold text-ak-ink">{money(b.total_amount, lang)}</span>}
              onClick={() => setBill(b)}
            />
          ))}
        </div>
      )}

      <SupplierSheet supplier={open} branchId={activeBranchId} onClose={() => setOpen(null)} onChanged={load} />
      <BillSheet open={newBill} suppliers={suppliers} branchId={activeBranchId} onClose={() => setNewBill(false)} onSaved={load} />

      <Sheet
        open={!!bill}
        onClose={() => setBill(null)}
        title={bill?.supplier?.name}
        subtitle={bill ? `${bill.invoice_number} · ${formatDate(bill.invoice_date, lang)}` : undefined}
      >
        {bill && (
          <ul className="divide-y divide-ak-line">
            {(bill.items || []).map((it) => (
              <li key={it.id} className="flex justify-between gap-2 py-2 ak-small text-ak-ink-2">
                <span className="truncate">
                  {it.product?.name} × {it.quantity}
                </span>
                <span>{money(it.total_amount, lang)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2 py-2 ak-body font-bold text-ak-ink">
              <span>{t('shop.total', 'Total')}</span>
              <span>{money(bill.total_amount, lang)}</span>
            </li>
            <li className="flex justify-between gap-2 py-2 ak-small text-ak-ink-2">
              <span>{t('shop.paid', 'Paid')}</span>
              <span>{money(bill.paid_amount, lang)}</span>
            </li>
          </ul>
        )}
      </Sheet>

      <Sheet open={adding} onClose={() => setAdding(false)} title={t('stock.new_supplier_title', 'New supplier')}>
        <div className="space-y-3">
          <Field
            label={t('stock.supplier_name', 'Supplier name')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Field
            label={t('stock.supplier_phone', 'Phone')}
            inputMode="numeric"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^\d+]/g, '').slice(0, 13) })}
          />
          <Field
            label={t('stock.gstin_optional', 'GSTIN (optional)')}
            value={form.gstin}
            onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
          />
          <Button size="lg" fullWidth loading={busy} disabled={!form.name.trim() || form.phone.trim().length < 10} onClick={addSupplier}>
            {t('stock.save', 'Save')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
