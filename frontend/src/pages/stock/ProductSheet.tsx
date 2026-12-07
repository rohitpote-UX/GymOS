import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet, SkeletonRow } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatDateTime, money } from '../../lib/formatters';
import { expiresInDays, qtyOf, type Stock, type StockProduct } from './useStock';

interface Movement {
  id: number;
  type: string;
  quantity_change: number;
  quantity_after: number;
  notes: string | null;
  created_at: string;
  user?: { name: string } | null;
}

interface Props {
  product: StockProduct | null;
  stock: Stock;
  onClose: () => void;
  onAddStock: () => void;
  onEdit: () => void;
}

/** One product: numbers, batches, history, and the rare actions (move, stop selling). */
export function ProductSheet({ product, stock, onClose, onAddStock, onEdit }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { user } = useAuth();
  const otherBranches = (user?.branches || []).filter((b) => b.id !== stock.branchId);
  const [history, setHistory] = useState<Movement[] | null>(null);
  const [moving, setMoving] = useState(false);
  const [toBranch, setToBranch] = useState<number | null>(null);
  const [moveQty, setMoveQty] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setHistory(null);
    setMoving(false);
    if (!product) return;
    api
      .get('/inventory/movements', { params: { product_id: product.id, branch_id: stock.branchId, per_page: 15 } })
      .then((res) => setHistory(res.data.movements?.data || []))
      .catch(() => setHistory([]));
  }, [product, stock.branchId]);

  if (!product) return null;
  const qty = qtyOf(product);
  const exp = expiresInDays(product);

  const move = async () => {
    setBusy(true);
    try {
      await api.post('/inventory/transfers', {
        from_branch_id: stock.branchId,
        to_branch_id: toBranch,
        items: [{ product_id: product.id, quantity: parseInt(moveQty, 10) }],
      });
      toast.success(t('stock.moved', 'Stock moved'));
      stock.reload();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async () => {
    try {
      await api.put(`/products/${product.id}`, { is_active: !product.is_active });
      toast.success(product.is_active ? t('stock.stopped', 'Hidden from Sell') : t('stock.restarted', 'Back on Sell'));
      stock.reload();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Sheet open onClose={onClose} title={product.name} subtitle={[product.flavour, product.size].filter(Boolean).join(' · ') || undefined}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label={t('stock.in_stock', 'In stock')} value={String(qty)} />
          <Stat label={t('stock.sell_price', 'Selling price')} value={money(product.selling_price, lang)} />
          <Stat label={t('stock.cost_each', 'Cost of one')} value={money(product.cost_price, lang)} />
        </div>
        <p className="ak-small text-ak-muted">
          {product.last_sold_at
            ? t('stock.last_sold', 'Last sold {{date}}', { date: formatDate(product.last_sold_at, lang) })
            : t('stock.never_sold', 'Not sold yet')}
          {exp !== null &&
            ` · ${exp < 0 ? t('stock.expired', 'Expired') : t('stock.expires_in', 'Expires in {{count}} days', { count: exp })}`}
        </p>

        <Button size="lg" fullWidth onClick={onAddStock}>
          {t('stock.add_stock', 'Add stock')}
        </Button>

        {moving ? (
          <div className="space-y-3 rounded-2xl border border-ak-line p-3">
            <ChoiceChips
              label={t('stock.to_branch', 'To branch')}
              value={toBranch ?? 0}
              onChange={setToBranch}
              options={otherBranches.map((b) => ({ value: b.id, label: b.name }))}
            />
            <Field
              label={t('stock.how_many', 'How many')}
              inputMode="numeric"
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value.replace(/\D/g, ''))}
            />
            <Button
              fullWidth
              variant="secondary"
              loading={busy}
              disabled={!toBranch || !(parseInt(moveQty, 10) > 0) || parseInt(moveQty, 10) > qty}
              onClick={move}
            >
              {t('stock.move', 'Move stock')}
            </Button>
          </div>
        ) : null}

        <div className={otherBranches.length > 0 && !moving ? 'grid grid-cols-2 gap-2' : ''}>
          <Button variant="secondary" fullWidth onClick={onEdit}>
            {t('stock.edit', 'Edit')}
          </Button>
          {otherBranches.length > 0 && !moving && (
            <Button variant="secondary" disabled={qty <= 0} onClick={() => setMoving(true)}>
              {t('stock.move', 'Move stock')}
            </Button>
          )}
        </div>
        <Button variant="ghost" fullWidth onClick={toggleActive}>
          {product.is_active ? t('stock.stop_selling', 'Stop selling') : t('stock.sell_again', 'Sell again')}
        </Button>

        <div className="space-y-1">
          <p className="ak-small font-semibold text-ak-ink-2">{t('stock.history', 'History')}</p>
          {history === null ? (
            <SkeletonRow />
          ) : history.length === 0 ? (
            <p className="ak-small text-ak-muted">{t('stock.no_history', 'No changes yet')}</p>
          ) : (
            <ul className="divide-y divide-ak-line">
              {history.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block ak-small text-ak-ink truncate">{t(`stock.move_${m.type}`, m.type.replace(/_/g, ' '))}</span>
                    <span className="block ak-tiny text-ak-muted truncate">
                      {formatDateTime(m.created_at, lang)}
                      {m.user?.name ? ` · ${m.user.name}` : ''}
                    </span>
                  </span>
                  <span className={`ak-body font-bold shrink-0 ${m.quantity_change > 0 ? 'text-ak-ink' : 'text-ak-muted'}`}>
                    {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-ak-sunken px-2 py-2.5">
      <p className="ak-tiny text-ak-muted">{label}</p>
      <p className="ak-body font-bold text-ak-ink truncate">{value}</p>
    </div>
  );
}
