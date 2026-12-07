import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Phone } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, MoneyField, Sheet, SkeletonRow } from '../../components/ui';
import { formatDate, money, phoneDisplay } from '../../lib/formatters';
import { buildWaUrl, cleanPhone } from '../../lib/whatsapp';

export interface SupplierRow {
  id: number;
  name: string;
  company_name?: string | null;
  phone: string;
  total_purchased?: string | number;
  total_paid?: string | number;
  outstanding_balance?: string | number;
}

interface Ledger {
  id: number;
  transaction_type: string;
  reference_number: string | null;
  debit: string | number;
  credit: string | number;
  transaction_date: string;
}

type PayMode = 'cash' | 'upi' | 'bank_transfer' | 'cheque';

/** One supplier: what you owe, the bills/payments, pay now. */
export function SupplierSheet({
  supplier,
  branchId,
  onClose,
  onChanged,
}: {
  supplier: SupplierRow | null;
  branchId: number | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [rows, setRows] = useState<Ledger[] | null>(null);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState<number | ''>('');
  const [mode, setMode] = useState<PayMode>('upi');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRows(null);
    setPaying(false);
    if (!supplier) return;
    setAmount(Number(supplier.outstanding_balance) || '');
    api
      .get(`/suppliers/${supplier.id}/ledger`)
      .then((res) => setRows(res.data.ledgers?.data || []))
      .catch(() => setRows([]));
  }, [supplier]);

  if (!supplier) return null;
  const owe = Number(supplier.outstanding_balance) || 0;

  const pay = async () => {
    setBusy(true);
    try {
      await api.post(`/suppliers/${supplier.id}/payments`, {
        amount: Number(amount),
        payment_mode: mode,
        reference_id: ref.trim() || null,
        branch_id: branchId,
      });
      toast.success(t('stock.supplier_paid', 'Payment saved'));
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={supplier.name} subtitle={phoneDisplay(supplier.phone)}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-ak-sunken p-3 flex items-center justify-between">
          <span className="ak-body text-ak-ink-2">{owe > 0 ? t('stock.you_owe', 'You owe') : t('stock.all_paid', 'All paid')}</span>
          <span className="text-2xl font-bold text-ak-ink">{money(owe, lang)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={`tel:+${cleanPhone(supplier.phone)}`}
            className="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-ak-line bg-ak-surface ak-body font-semibold text-ak-ink"
          >
            <Phone size={18} aria-hidden="true" /> {t('stock.call', 'Call')}
          </a>
          <a
            href={buildWaUrl(supplier.phone, '')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-ak-line bg-ak-surface ak-body font-semibold text-ak-ink"
          >
            <MessageCircle size={18} aria-hidden="true" /> WhatsApp
          </a>
        </div>

        {paying ? (
          <div className="space-y-3 rounded-2xl border border-ak-line p-3">
            <MoneyField label={t('stock.pay_amount', 'Amount paid')} value={amount} onChange={setAmount} fullAmount={owe || undefined} />
            <ChoiceChips
              label={t('shop.pay_by', 'Paid by')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'upi', label: t('shop.upi', 'UPI') },
                { value: 'cash', label: t('shop.cash', 'Cash') },
                { value: 'bank_transfer', label: t('stock.bank', 'Bank') },
                { value: 'cheque', label: t('stock.cheque', 'Cheque') },
              ]}
            />
            <Field label={t('stock.ref_optional', 'UTR / cheque no. (optional)')} value={ref} onChange={(e) => setRef(e.target.value)} />
            <Button size="lg" fullWidth loading={busy} disabled={!(Number(amount) >= 1)} onClick={pay}>
              {t('stock.save_payment', 'Save payment')}
            </Button>
          </div>
        ) : (
          <Button size="lg" fullWidth disabled={owe <= 0} onClick={() => setPaying(true)}>
            {t('stock.pay_supplier', 'Pay supplier')}
          </Button>
        )}

        <div className="space-y-1">
          <p className="ak-small font-semibold text-ak-ink-2">{t('stock.history', 'History')}</p>
          {rows === null ? (
            <SkeletonRow />
          ) : rows.length === 0 ? (
            <p className="ak-small text-ak-muted">{t('stock.no_history', 'No changes yet')}</p>
          ) : (
            <ul className="divide-y divide-ak-line">
              {rows.map((r) => {
                const bill = Number(r.debit) > 0;
                return (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block ak-small text-ak-ink truncate">
                        {bill ? t('stock.ledger_bill', 'Bill') : t('stock.ledger_paid', 'Paid')} {r.reference_number ?? ''}
                      </span>
                      <span className="block ak-tiny text-ak-muted">{formatDate(r.transaction_date, lang)}</span>
                    </span>
                    <span className={`ak-body font-bold shrink-0 ${bill ? 'text-ak-ink' : 'text-ak-muted'}`}>
                      {bill ? money(r.debit, lang) : `− ${money(r.credit, lang)}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  );
}
