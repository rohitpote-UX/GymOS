import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export interface StockProduct {
  id: number;
  name: string;
  brand: string | null;
  category: string;
  sku: string | null;
  barcode: string | null;
  size: string | null;
  weight: string | null;
  flavour: string | null;
  image_url?: string | null;
  photo_data?: string | null;
  cost_price: string | number;
  selling_price: string | number;
  mrp: string | number | null;
  tax_percent: string | number;
  min_stock_alert: number;
  is_active: boolean;
  created_at?: string;
  last_sold_at?: string | null;
  default_supplier?: { id: number; name: string } | null;
  branch_stocks?: Array<{ branch_id: number; quantity: number }>;
  batches?: Array<{ id: number; batch_number: string; current_quantity: number; expiry_date: string | null }>;
}

export interface Supplier {
  id: number;
  name: string;
  company_name?: string | null;
  phone: string;
  outstanding_balance?: string | number;
}

export type StockFilter = 'all' | 'low' | 'expiring' | 'dead';

export const EXPIRING_DAYS = 30;
export const DEAD_DAYS = 60;
const DAY = 86_400_000;

export const qtyOf = (p: StockProduct) => Number(p.branch_stocks?.[0]?.quantity ?? 0);

export function isLow(p: StockProduct) {
  return qtyOf(p) <= Number(p.min_stock_alert ?? 0);
}

/** Days until the nearest batch with stock expires (null = no expiry). */
export function expiresInDays(p: StockProduct, now = Date.now()): number | null {
  const dates = (p.batches || [])
    .filter((b) => b.current_quantity > 0 && b.expiry_date)
    .map((b) => new Date(b.expiry_date as string).getTime());
  if (!dates.length) return null;
  return Math.floor((Math.min(...dates) - now) / DAY);
}

/** In stock but not sold for DEAD_DAYS (or never sold and added that long ago). */
export function isDead(p: StockProduct, now = Date.now()) {
  if (qtyOf(p) <= 0) return false;
  const since = p.last_sold_at || p.created_at;
  return !!since && now - new Date(since).getTime() > DEAD_DAYS * DAY;
}

export function useStock() {
  const { activeBranchId } = useAuth();
  const [products, setProducts] = useState<StockProduct[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', { params: { branch_id: activeBranchId, per_page: 200 } });
      setProducts(res.data.products?.data || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  const loadSuppliers = useCallback(async () => {
    try {
      const res = await api.get('/suppliers', { params: { per_page: 100 } });
      setSuppliers(res.data.suppliers?.data || res.data.data || []);
    } catch {
      setSuppliers([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const now = Date.now();
    return {
      all: products.length,
      low: products.filter((p) => p.is_active && isLow(p)).length,
      expiring: products.filter((p) => {
        const d = expiresInDays(p, now);
        return d !== null && d <= EXPIRING_DAYS;
      }).length,
      dead: products.filter((p) => isDead(p, now)).length,
    };
  }, [products]);

  return { products, suppliers, loading, counts, reload: load, loadSuppliers, branchId: activeBranchId };
}

export type Stock = ReturnType<typeof useStock>;
