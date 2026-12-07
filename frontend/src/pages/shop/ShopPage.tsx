import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanBarcode, ShoppingCart } from 'lucide-react';
import { toast } from '../../components/feedback/feedbackStore';
import { ChoiceChips, EmptyState, IconButton, PageHeader, SearchBox, SkeletonCard, Tabs } from '../../components/ui';
import { CameraScanner } from '../../features/scanner/CameraScanner';
import { money } from '../../lib/formatters';
import { CartSheet } from './CartSheet';
import { ProductTile } from './ProductTile';
import { SalesList } from './SalesList';
import { useShop, type ShopProduct } from './useShop';

const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'];
const CATEGORY_LABELS: Record<string, string> = {
  whey_protein: 'Whey',
  creatine: 'Creatine',
  pre_workout: 'Pre-workout',
  protein_bars: 'Bars & snacks',
  energy_drinks: 'Drinks',
  shakers: 'Shakers',
  gym_accessories: 'Accessories',
};

/** Sell: tap photo tiles (recent first) or scan, then pay from the cart sheet. */
export default function ShopPage() {
  const { t, i18n } = useTranslation();
  const shop = useShop();
  const [tab, setTab] = useState<'sell' | 'sales'>('sell');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [scanning, setScanning] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const categories = useMemo(() => ['all', ...Array.from(new Set(shop.products.map((p) => p.category))).filter(Boolean)], [shop.products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shop.products.filter(
      (p) =>
        (category === 'all' || p.category === category) &&
        (!q || [p.name, p.brand, p.barcode, p.flavour].some((v) => v && v.toLowerCase().includes(q))),
    );
  }, [shop.products, search, category]);

  const add = (p: ShopProduct) => {
    const result = shop.add(p);
    if (result === 'out_of_stock') toast.error(t('shop.out_of_stock', '{{name}} is out of stock', { name: p.name }));
    if (result === 'max_stock') toast.info(t('shop.no_more_stock', 'No more {{name}} in stock', { name: p.name }));
  };

  const onCode = async (code: string) => {
    const p = await shop.findByBarcode(code);
    if (p) {
      add(p);
      toast.success(t('shop.added', '{{name}} added', { name: p.name }));
    } else {
      toast.error(t('shop.code_not_found', 'No product with code {{code}}', { code }));
    }
  };

  const qtyIn = (id: number) => shop.cart.find((l) => l.product.id === id)?.quantity ?? 0;
  const catLabel = (key: string) =>
    key === 'all' ? t('shop.cat_all', 'All') : t(`shop.cat_${key}`, CATEGORY_LABELS[key] ?? key.replace(/_/g, ' '));

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-4 py-4 space-y-4 pb-28">
      <PageHeader
        title={t('shop.title', 'Sell')}
        action={
          tab === 'sell' ? (
            <IconButton
              variant="surface"
              label={t('shop.scan', 'Scan barcode')}
              icon={<ScanBarcode size={20} />}
              onClick={() => setScanning(true)}
            />
          ) : undefined
        }
      />
      <Tabs
        ariaLabel={t('shop.title', 'Sell')}
        value={tab}
        onChange={setTab}
        items={[
          { value: 'sell', label: t('shop.tab_sell', 'Sell') },
          { value: 'sales', label: t('shop.tab_sales', 'Sales') },
        ]}
      />

      {tab === 'sales' ? (
        <SalesList branchId={shop.branchId} />
      ) : (
        <>
          <SearchBox value={search} onChange={setSearch} placeholder={t('shop.search', 'Search product or code')} />
          {categories.length > 2 && (
            <div className="overflow-x-auto -mx-1 px-1">
              <ChoiceChips
                label={t('shop.category', 'Category')}
                value={category}
                onChange={setCategory}
                options={categories.map((c) => ({ value: c, label: catLabel(c) }))}
              />
            </div>
          )}

          {shop.loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              title={
                shop.products.length === 0
                  ? t('shop.no_products', 'No products yet. Add them in Stock.')
                  : t('shop.nothing_found', 'Nothing found')
              }
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {visible.map((p) => (
                <ProductTile key={p.id} product={p} inCart={qtyIn(p.id)} onAdd={() => add(p)} />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'sell' && shop.itemCount > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed z-30 left-4 right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 md:left-auto md:right-6 md:w-96 min-h-14 px-4 rounded-2xl bg-ak-red-solid text-white shadow-[var(--ak-shadow-float)] flex items-center justify-between gap-3 cursor-pointer"
        >
          <span className="flex items-center gap-2 ak-body font-semibold">
            <ShoppingCart size={20} aria-hidden="true" />
            {t('shop.items_n', '{{count}} items', { count: shop.itemCount })}
          </span>
          <span className="text-lg font-bold">{money(shop.totalFor(0), i18n.language)} →</span>
        </button>
      )}

      <CartSheet open={cartOpen} shop={shop} onClose={() => setCartOpen(false)} />
      <CameraScanner
        open={scanning}
        onClose={() => setScanning(false)}
        onCode={onCode}
        onManual={onCode}
        formats={BARCODE_FORMATS}
        hint={t('shop.scan_hint', 'Hold the product barcode inside the box')}
      />
    </div>
  );
}
