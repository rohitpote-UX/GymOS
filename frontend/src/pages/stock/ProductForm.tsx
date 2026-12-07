import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ScanBarcode } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, IconButton, MoneyField, Sheet } from '../../components/ui';
import { CameraScanner } from '../../features/scanner/CameraScanner';
import { fileToSmallDataUrl } from '../../lib/imageData';
import type { Stock, StockProduct } from './useStock';

export const STOCK_CATEGORIES = [
  'whey_protein',
  'mass_gainers',
  'creatine',
  'pre_workout',
  'protein_bars',
  'energy_drinks',
  'shakers',
  'gym_accessories',
  'gym_merchandise',
  'custom',
] as const;

const BARCODES = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'];

interface Props {
  open: boolean;
  product: StockProduct | null; // null = new
  stock: Stock;
  onClose: () => void;
}

const blank = { name: '', category: 'whey_protein', barcode: '', flavour: '', size: '', photo: '', alert: 5 };

/** Add or edit a product. Only name, category and prices are needed. */
export function ProductForm({ open, product, stock, onClose }: Props) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState(blank);
  const [price, setPrice] = useState<number | ''>('');
  const [cost, setCost] = useState<number | ''>('');
  const [opening, setOpening] = useState<number | ''>('');
  const [tax, setTax] = useState<number>(0);
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF(
      product
        ? {
            name: product.name,
            category: product.category,
            barcode: product.barcode ?? '',
            flavour: product.flavour ?? '',
            size: product.size ?? '',
            photo: product.photo_data ?? '',
            alert: product.min_stock_alert ?? 5,
          }
        : blank,
    );
    setPrice(product ? Number(product.selling_price) : '');
    setCost(product ? Number(product.cost_price) : '');
    setTax(product ? Number(product.tax_percent) || 0 : 0);
    setOpening('');
  }, [open, product]);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try {
      setF((prev) => ({ ...prev, photo: '' }));
      const data = await fileToSmallDataUrl(file);
      setF((prev) => ({ ...prev, photo: data }));
    } catch {
      toast.error(t('stock.photo_failed', 'Could not read that photo'));
    }
  };

  const save = async () => {
    setBusy(true);
    const body = {
      name: f.name.trim(),
      category: f.category,
      barcode: f.barcode.trim() || null,
      flavour: f.flavour.trim() || null,
      size: f.size.trim() || null,
      photo_data: f.photo || null,
      selling_price: Number(price) || 0,
      cost_price: Number(cost) || 0,
      mrp: Number(price) || 0,
      tax_percent: tax,
      min_stock_alert: f.alert,
    };
    try {
      if (product) await api.put(`/products/${product.id}`, body);
      else await api.post('/products', { ...body, opening_stock: Number(opening) || 0, branch_id: stock.branchId });
      toast.success(t('stock.product_saved', 'Product saved'));
      stock.reload();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={product ? t('stock.edit_product', 'Edit product') : t('stock.new_product', 'New product')}>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-20 h-20 shrink-0 rounded-2xl border border-dashed border-ak-line bg-ak-sunken overflow-hidden flex items-center justify-center cursor-pointer"
            aria-label={t('stock.add_photo', 'Add photo')}
          >
            {f.photo ? <img src={f.photo} alt="" className="w-full h-full object-cover" /> : <Camera size={26} className="text-ak-muted" />}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => pickPhoto(e.target.files?.[0])}
          />
          <Field
            label={t('stock.product_name', 'Product name')}
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            containerClassName="flex-1"
          />
        </div>

        <ChoiceChips
          label={t('shop.category', 'Category')}
          value={f.category}
          onChange={(v) => setF({ ...f, category: v })}
          options={STOCK_CATEGORIES.map((c) => ({ value: c, label: t(`stock.cat_${c}`) }))}
        />

        <div className="grid grid-cols-2 gap-2">
          <MoneyField label={t('stock.sell_price', 'Selling price')} value={price} onChange={setPrice} />
          <MoneyField label={t('stock.cost_each', 'Cost of one')} value={cost} onChange={setCost} />
        </div>
        {!product && (
          <Field
            label={t('stock.opening', 'How many you have now')}
            inputMode="numeric"
            value={opening}
            onChange={(e) => setOpening(e.target.value === '' ? '' : parseInt(e.target.value.replace(/\D/g, '') || '0', 10))}
          />
        )}

        <details className="rounded-2xl border border-ak-line px-3 py-2">
          <summary className="ak-small font-semibold text-ak-ink-2 cursor-pointer min-h-9 flex items-center">
            {t('stock.more_details', 'More details')}
          </summary>
          <div className="space-y-3 pt-2">
            <Field
              label={t('stock.barcode', 'Barcode')}
              value={f.barcode}
              onChange={(e) => setF({ ...f, barcode: e.target.value })}
              suffix={
                <IconButton
                  size="sm"
                  variant="ghost"
                  label={t('shop.scan', 'Scan barcode')}
                  icon={<ScanBarcode size={18} />}
                  onClick={() => setScan(true)}
                />
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('stock.flavour', 'Flavour')} value={f.flavour} onChange={(e) => setF({ ...f, flavour: e.target.value })} />
              <Field label={t('stock.size', 'Size')} value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} />
            </div>
            <ChoiceChips
              label={t('stock.gst', 'GST %')}
              value={tax}
              onChange={setTax}
              options={[0, 5, 12, 18, 28].map((n) => ({ value: n, label: `${n}%` }))}
            />
            <Field
              label={t('stock.alert_at', 'Warn me when stock is')}
              inputMode="numeric"
              value={f.alert}
              onChange={(e) => setF({ ...f, alert: parseInt(e.target.value.replace(/\D/g, '') || '0', 10) })}
            />
          </div>
        </details>

        <Button size="lg" fullWidth loading={busy} disabled={!f.name.trim() || !(Number(price) > 0)} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
      <CameraScanner
        open={scan}
        onClose={() => setScan(false)}
        formats={BARCODES}
        onCode={(code) => {
          setF((prev) => ({ ...prev, barcode: code }));
          setScan(false);
        }}
        onManual={(code) => {
          setF((prev) => ({ ...prev, barcode: code }));
          setScan(false);
        }}
      />
    </Sheet>
  );
}
