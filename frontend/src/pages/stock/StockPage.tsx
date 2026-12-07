import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal, Plus } from 'lucide-react';
import {
  Button,
  ChoiceChips,
  EmptyState,
  IconButton,
  ListRow,
  PageHeader,
  SearchBox,
  Sheet,
  SkeletonRow,
  StatusPill,
} from '../../components/ui';
import { money } from '../../lib/formatters';
import { AddStockSheet } from './AddStockSheet';
import { ProductForm } from './ProductForm';
import { ProductSheet } from './ProductSheet';
import { EXPIRING_DAYS, expiresInDays, isDead, isLow, qtyOf, useStock, type StockFilter, type StockProduct } from './useStock';

/** Stock: one list, three problem chips, "+" to add stock, everything else under ⋯. */
export default function StockPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const stock = useStock();
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<StockProduct | null>(null);
  const [open, setOpen] = useState<StockProduct | null>(null);
  const [editing, setEditing] = useState<StockProduct | null | 'new'>(null);
  const [more, setMore] = useState(false);

  const list = useMemo(() => {
    const now = Date.now();
    const q = search.trim().toLowerCase();
    return stock.products.filter((p) => {
      if (q && ![p.name, p.brand, p.barcode, p.flavour].some((v) => v && v.toLowerCase().includes(q))) return false;
      if (filter === 'low') return p.is_active && isLow(p);
      if (filter === 'expiring') {
        const d = expiresInDays(p, now);
        return d !== null && d <= EXPIRING_DAYS;
      }
      if (filter === 'dead') return isDead(p, now);
      return true;
    });
  }, [stock.products, filter, search]);

  const worth = stock.products.reduce((s, p) => s + qtyOf(p) * (Number(p.cost_price) || 0), 0);

  const pill = (p: StockProduct) => {
    const d = expiresInDays(p);
    if (d !== null && d < 0) return <StatusPill status="expired" label={t('stock.expired', 'Expired')} />;
    if (p.is_active && isLow(p)) return <StatusPill status="due" label={t('stock.low', 'Low')} />;
    if (d !== null && d <= EXPIRING_DAYS) return <StatusPill status="ending" label={t('stock.expiring', 'Expiring')} />;
    if (isDead(p)) return <StatusPill status="frozen" label={t('stock.dead', 'Not selling')} />;
    if (!p.is_active) return <StatusPill status="frozen" label={t('stock.hidden', 'Hidden')} />;
    return null;
  };

  const thumb = (p: StockProduct) => {
    const src = p.photo_data || p.image_url;
    return (
      <span className="w-11 h-11 rounded-xl bg-ak-sunken overflow-hidden flex items-center justify-center shrink-0">
        {src ? (
          <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <span className="ak-small font-bold text-ak-muted">{p.name.slice(0, 2).toUpperCase()}</span>
        )}
      </span>
    );
  };

  return (
    <div className="w-full min-w-0 max-w-3xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('stock.title', 'Stock')}
        subtitle={
          stock.loading
            ? undefined
            : t('stock.summary', '{{count}} products · worth {{amount}}', { count: stock.products.length, amount: money(worth, lang) })
        }
        action={
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus size={18} aria-hidden="true" /> {t('stock.new_product_short', 'Product')}
            </Button>
            <IconButton
              variant="surface"
              label={t('stock.more', 'More')}
              icon={<MoreHorizontal size={20} />}
              onClick={() => setMore(true)}
            />
          </div>
        }
      />

      <SearchBox value={search} onChange={setSearch} placeholder={t('shop.search', 'Search product or code')} />
      <ChoiceChips
        label={t('stock.show', 'Show')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('shop.cat_all', 'All') },
          { value: 'low', label: `${t('stock.low', 'Low')} (${stock.counts.low})` },
          { value: 'expiring', label: `${t('stock.expiring', 'Expiring')} (${stock.counts.expiring})` },
          { value: 'dead', label: `${t('stock.dead', 'Not selling')} (${stock.counts.dead})` },
        ]}
      />
      {filter === 'dead' && (
        <p className="ak-small text-ak-muted">{t('stock.dead_hint', 'In stock but not sold for 60 days. Try a discount.')}</p>
      )}

      {stock.loading ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          title={stock.products.length === 0 ? t('stock.empty', 'No products yet') : t('stock.none_here', 'Nothing here. All good.')}
          actionLabel={stock.products.length === 0 ? t('stock.new_product', 'New product') : undefined}
          onAction={stock.products.length === 0 ? () => setEditing('new') : undefined}
        />
      ) : (
        <div className="ak-card -mx-1 px-1">
          {list.map((p) => (
            <div key={p.id} className="flex items-center border-b border-ak-line last:border-b-0">
              <ListRow
                leading={thumb(p)}
                title={p.name}
                subtitle={
                  <span className="flex items-center gap-2 flex-wrap">
                    <span>
                      {t('shop.left_n', '{{count}} left', { count: qtyOf(p) })} · {money(p.selling_price, lang)}
                    </span>
                    {pill(p)}
                  </span>
                }
                onClick={() => setOpen(p)}
                className="flex-1 min-w-0"
              />
              <span className="pr-3 shrink-0">
                <IconButton
                  variant="surface"
                  label={t('stock.add_stock_for', 'Add stock for {{name}}', { name: p.name })}
                  icon={<Plus size={20} />}
                  onClick={() => setAdding(p)}
                />
              </span>
            </div>
          ))}
        </div>
      )}

      <AddStockSheet product={adding} stock={stock} onClose={() => setAdding(null)} />
      <ProductSheet
        product={open}
        stock={stock}
        onClose={() => setOpen(null)}
        onAddStock={() => {
          setAdding(open);
          setOpen(null);
        }}
        onEdit={() => {
          setEditing(open);
          setOpen(null);
        }}
      />
      <ProductForm open={editing !== null} product={editing === 'new' ? null : editing} stock={stock} onClose={() => setEditing(null)} />

      <Sheet open={more} onClose={() => setMore(false)} title={t('stock.more', 'More')}>
        <div className="-mx-1">
          <ListRow
            divided
            chevron
            title={t('stock.suppliers_bills', 'Suppliers & bills')}
            subtitle={t('stock.suppliers_hint', 'What you bought and what you owe')}
            onClick={() => navigate('/purchases')}
          />
          <ListRow
            divided
            chevron
            title={t('shop.title', 'Sell')}
            subtitle={t('stock.sell_hint', 'Open the shop counter')}
            onClick={() => navigate('/pos')}
          />
        </div>
      </Sheet>
    </div>
  );
}
