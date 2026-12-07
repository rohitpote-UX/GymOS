import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export interface ShopProduct {
  id: number;
  name: string;
  brand: string | null;
  category: string;
  barcode: string | null;
  flavour: string | null;
  size: string | null;
  image_url?: string | null;
  photo_data?: string | null;
  selling_price: string | number;
  tax_percent: string | number;
  branch_stocks?: Array<{ quantity: number }>;
}

export interface CartLine {
  product: ShopProduct;
  quantity: number;
  unitPrice: number;
  stock: number;
}

export type AddResult = 'added' | 'out_of_stock' | 'max_stock';

const RECENT_MAX = 12;

export const stockOf = (p: ShopProduct) => Number(p.branch_stocks?.[0]?.quantity ?? 0);
export const priceOf = (p: ShopProduct) => Number(p.selling_price) || 0;
export const photoOf = (p: ShopProduct) => p.photo_data || p.image_url || null;

/** Catalogue, cart and "recently sold" for the Sell screen. */
export function useShop() {
  const { user, activeBranchId } = useAuth();
  const recentKey = `shop_recent_${user?.gym?.id ?? 'x'}`;

  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [recent, setRecent] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(recentKey) || '[]');
    } catch {
      return [];
    }
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', { params: { branch_id: activeBranchId, is_active: true, per_page: 200 } });
      setProducts(res.data.products?.data || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  /** Recently sold first, then in stock, then by name. */
  const sorted = useMemo(() => {
    const rank = new Map(recent.map((id, i) => [id, i]));
    return [...products].sort((a, b) => {
      const ra = rank.get(a.id) ?? 999;
      const rb = rank.get(b.id) ?? 999;
      if (ra !== rb) return ra - rb;
      const sa = stockOf(a) > 0 ? 0 : 1;
      const sb = stockOf(b) > 0 ? 0 : 1;
      return sa - sb || a.name.localeCompare(b.name);
    });
  }, [products, recent]);

  const add = (product: ShopProduct): AddResult => {
    const stock = stockOf(product);
    if (stock <= 0) return 'out_of_stock';
    const line = cart.find((l) => l.product.id === product.id);
    if (line && line.quantity >= stock) return 'max_stock';
    setCart((prev) =>
      line
        ? prev.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [...prev, { product, quantity: 1, unitPrice: priceOf(product), stock }],
    );
    return 'added';
  };

  const setQty = (productId: number, qty: number) =>
    setCart((prev) =>
      qty <= 0
        ? prev.filter((l) => l.product.id !== productId)
        : prev.map((l) => (l.product.id === productId ? { ...l, quantity: Math.min(qty, l.stock) } : l)),
    );

  const findByBarcode = async (code: string): Promise<ShopProduct | null> => {
    const local = products.find((p) => p.barcode && p.barcode === code);
    if (local) return local;
    try {
      const res = await api.get(`/products/barcode/${encodeURIComponent(code)}`, { params: { branch_id: activeBranchId } });
      return res.data.product ?? null;
    } catch {
      return null;
    }
  };

  /** After a sale: remember what sold, empty the cart, refresh stock. */
  const finishSale = () => {
    const sold = cart.map((l) => l.product.id);
    const next = [...sold, ...recent.filter((id) => !sold.includes(id))].slice(0, RECENT_MAX);
    setRecent(next);
    localStorage.setItem(recentKey, JSON.stringify(next));
    setCart([]);
    load();
  };

  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);
  const subtotal = cart.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  /** Same rule as the server: tax per line on top of price, rounded to paise. */
  const totalFor = (discount: number) => {
    const tax = cart.reduce((s, l) => s + Math.round(l.quantity * l.unitPrice * (Number(l.product.tax_percent) || 0)) / 100, 0);
    return Math.max(0, Math.round((subtotal - discount + tax) * 100) / 100);
  };

  return {
    products: sorted,
    recentIds: recent,
    loading,
    cart,
    itemCount,
    subtotal,
    totalFor,
    add,
    setQty,
    clear: () => setCart([]),
    findByBarcode,
    finishSale,
    branchId: activeBranchId,
  };
}

export type Shop = ReturnType<typeof useShop>;
