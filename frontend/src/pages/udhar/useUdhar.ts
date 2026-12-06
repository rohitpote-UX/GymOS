import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';

export type UdharBucket = 'late' | 'soon' | 'all';

export interface UdharInvoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  status: string;
  effective_status?: string;
  days_overdue?: number;
  notes?: string;
  member?: {
    id: number;
    member_code: string;
    first_name: string;
    last_name?: string;
    phone: string;
    language?: string;
  };
  branch?: { id: number; name: string };
  membership?: { id: number; plan?: { id: number; name: string; price: number } };
}

export interface UdharKpis {
  total_outstanding: number;
  people_count: number;
  overdue_amount: number;
  partial_invoices_count: number;
  collected_today: number;
}

export function useUdhar(branchId?: number | null) {
  const [bucket, setBucket] = useState<UdharBucket>('late');
  const [search, setSearch] = useState('');
  const [kpis, setKpis] = useState<UdharKpis>({
    total_outstanding: 0,
    people_count: 0,
    overdue_amount: 0,
    partial_invoices_count: 0,
    collected_today: 0,
  });
  const [invoices, setInvoices] = useState<UdharInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const load = useCallback(
    async (targetPage = page) => {
      try {
        setLoading(true);
        const res = await api.get<{
          kpis: UdharKpis;
          invoices: { data: UdharInvoice[]; current_page: number; last_page: number };
        }>('/pending-payments', {
          params: {
            bucket,
            per_page: 30,
            page: targetPage,
            ...(branchId ? { branch_id: branchId } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        });
        setKpis(res.data.kpis);
        setInvoices(res.data.invoices?.data || []);
        setPage(res.data.invoices?.current_page || 1);
        setLastPage(res.data.invoices?.last_page || 1);
      } catch (err) {
        toast.error(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [bucket, branchId, page, search]
  );

  useEffect(() => {
    load(page);
  }, [load, page]);

  const changeBucket = (next: UdharBucket) => {
    setPage(1);
    setBucket(next);
  };

  const changeSearch = (next: string) => {
    setPage(1);
    setSearch(next);
  };

  return {
    bucket,
    setBucket: changeBucket,
    search,
    setSearch: changeSearch,
    kpis,
    invoices,
    loading,
    page,
    lastPage,
    setPage,
    refresh: () => load(page),
  };
}
