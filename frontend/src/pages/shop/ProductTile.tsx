import { useTranslation } from 'react-i18next';
import { money } from '../../lib/formatters';
import { photoOf, priceOf, stockOf, type ShopProduct } from './useShop';

interface Props {
  product: ShopProduct;
  inCart: number;
  onAdd: () => void;
}

/** Big tap target: photo (or first letters), name, price, stock left. */
export function ProductTile({ product, inCart, onAdd }: Props) {
  const { t, i18n } = useTranslation();
  const stock = stockOf(product);
  const photo = photoOf(product);
  const out = stock <= 0;
  const initials = product.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const detail = [product.flavour, product.size].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={out}
      aria-label={`${product.name}, ${money(priceOf(product), i18n.language)}`}
      className="relative flex flex-col text-left rounded-2xl border border-ak-line bg-ak-surface overflow-hidden cursor-pointer transition-colors hover:bg-ak-sunken disabled:opacity-55 disabled:cursor-not-allowed"
    >
      <div className="aspect-square w-full bg-ak-sunken flex items-center justify-center">
        {photo ? (
          <img src={photo} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <span className="text-2xl font-bold text-ak-muted" aria-hidden="true">
            {initials}
          </span>
        )}
      </div>
      {inCart > 0 && (
        <span className="absolute top-2 right-2 min-w-7 h-7 px-2 rounded-full bg-ak-red-solid text-white ak-small font-bold flex items-center justify-center">
          {inCart}
        </span>
      )}
      <div className="p-2.5 space-y-0.5">
        <p className="ak-small font-semibold text-ak-ink line-clamp-2 leading-tight">{product.name}</p>
        {detail && <p className="ak-tiny text-ak-muted truncate">{detail}</p>}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <span className="ak-body font-bold text-ak-ink">{money(priceOf(product), i18n.language)}</span>
          <span
            className={`ak-tiny ${out ? 'text-ak-danger font-semibold' : stock <= 3 ? 'text-ak-amber font-semibold' : 'text-ak-muted'}`}
          >
            {out ? t('shop.out', 'Out') : t('shop.left_n', '{{count}} left', { count: stock })}
          </span>
        </div>
      </div>
    </button>
  );
}
