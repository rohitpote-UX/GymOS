import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { toast } from '../components/feedback/feedbackStore';
import { money } from '../lib/formatters';
import {
  Button,
  Card,
  EmptyState,
  HisaabStrip,
  ListRow,
  PageHeader,
  SkeletonCard,
  StatTile,
  Tabs,
} from '../components/ui';

type ProfitTab = 'products' | 'slow' | 'losses' | 'branches';

interface OverviewKpis {
  period_supplement_revenue: number;
  period_collections: number;
  period_cogs: number;
  period_gross_profit: number;
  period_gross_margin_percent: number;
  inventory_cost_valuation: number;
  inventory_retail_valuation: number;
  today_revenue: number;
  stock_loss_write_off: number;
  supplier_outstanding_dues: number;
}

export default function Profitability() {
  const { t, i18n } = useTranslation();
  const { activeBranchId } = useAuth();

  const today = new Date().toISOString().slice(0, 10);
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .slice(0, 10);

  const [period, setPeriod] = useState<'this_month' | 'last_30'>('this_month');
  const [dateRange, setDateRange] = useState({ from: firstDayOfMonth, to: today });
  const [tab, setTab] = useState<ProfitTab>('products');

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingTab, setLoadingTab] = useState(false);
  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [tabCache, setTabCache] = useState<Record<string, any>>({});

  const params = {
    branch_id: activeBranchId,
    from: dateRange.from,
    to: dateRange.to,
  };

  const loadOverview = useCallback(async () => {
    try {
      setLoadingOverview(true);
      const res = await api.get<{ kpis: OverviewKpis }>('/profitability/overview', {
        params: { branch_id: activeBranchId, from: dateRange.from, to: dateRange.to },
      });
      setKpis(res.data.kpis);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoadingOverview(false);
    }
  }, [activeBranchId, dateRange.from, dateRange.to]);

  const loadTabData = useCallback(
    async (target: ProfitTab) => {
      const endpoints: Record<ProfitTab, string> = {
        products: '/profitability/product-performance',
        slow: '/profitability/slow-moving',
        losses: '/profitability/stock-loss',
        branches: '/profitability/branch-matrix',
      };
      try {
        setLoadingTab(true);
        const res = await api.get(endpoints[target], { params });
        setTabCache((prev) => ({ ...prev, [target]: res.data }));
      } catch (err) {
        toast.error(errorMessage(err));
      } finally {
        setLoadingTab(false);
      }
    },
    [activeBranchId, dateRange.from, dateRange.to]
  );

  useEffect(() => {
    setTabCache({});
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!tabCache[tab]) {
      loadTabData(tab);
    }
  }, [tab, tabCache, loadTabData]);

  const switchPeriod = (next: 'this_month' | 'last_30') => {
    setPeriod(next);
    if (next === 'this_month') {
      setDateRange({ from: firstDayOfMonth, to: today });
    } else {
      const past30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      setDateRange({ from: past30, to: today });
    }
  };

  const tabData = tabCache[tab];
  const products = (tabData?.performance || []) as Array<{
    product_id: number;
    product_name: string;
    units_sold: number;
    total_revenue: number;
    total_cogs: number;
    gross_profit: number;
  }>;
  const slowItems = (tabData?.items || []) as Array<{
    product_id: number;
    product_name: string;
    quantity: number;
    capital_tied_up: number | string;
  }>;
  const lossItems = (tabData?.losses?.data || []) as Array<{
    id: number;
    total_cost: number | string;
    quantity_change: number;
    notes?: string;
    type?: string;
    product?: { name: string };
  }>;
  const branchRows = (tabData?.matrix || []) as Array<{
    branch_id: number;
    branch_name: string;
    revenue: number;
    cogs: number;
    gross_profit: number;
    stock_units: number;
  }>;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('nav.profitability', 'Shop profit')}
        subtitle={t('profit.shop_formula', 'Money in − Cost = Profit')}
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={period === 'this_month' ? 'primary' : 'secondary'}
              onClick={() => switchPeriod('this_month')}
            >
              {t('ui.this_month', 'This month')}
            </Button>
            <Button
              size="sm"
              variant={period === 'last_30' ? 'primary' : 'secondary'}
              onClick={() => switchPeriod('last_30')}
            >
              {t('ui.30_days', '30 days')}
            </Button>
          </div>
        }
      />

      {loadingOverview && !kpis ? (
        <SkeletonCard />
      ) : kpis ? (
        <>
          <HisaabStrip
            label={t('profit.profit', 'Profit')}
            amount={kpis.period_gross_profit}
            tone={kpis.period_gross_profit >= 0 ? 'green' : 'amber'}
            footer={
              <div className="flex flex-wrap gap-x-4 gap-y-1 ak-body-sm text-white/80 tabular-nums">
                <span>
                  {t('profit.money_in', 'Money in')}: {money(kpis.period_supplement_revenue, i18n.language)}
                </span>
                <span>
                  {t('profit.cost', 'Cost')}: {money(kpis.period_cogs, i18n.language)}
                </span>
              </div>
            }
          />

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatTile
              label={t('profit.money_in', 'Money in')}
              value={money(kpis.period_supplement_revenue, i18n.language)}
              hint={`${t('counter.paid_label', 'Paid')}: ${money(kpis.period_collections, i18n.language)}`}
            />
            <StatTile
              label={t('profit.cost', 'Cost')}
              value={money(kpis.period_cogs, i18n.language)}
            />
            <StatTile
              label={t('ui.stock_value', 'Stock value')}
              value={money(kpis.inventory_cost_valuation, i18n.language)}
            />
            <StatTile
              label={t('profit.loss', 'Loss')}
              value={money(kpis.stock_loss_write_off, i18n.language)}
              tone={kpis.stock_loss_write_off > 0 ? 'amber' : 'neutral'}
            />
          </div>
        </>
      ) : null}

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as ProfitTab)}
        items={[
          { value: 'products', label: 'Items sold' },
          { value: 'slow', label: 'Slow stock' },
          { value: 'losses', label: t('profit.loss', 'Loss') },
          { value: 'branches', label: 'Branches' },
        ]}
      />

      {loadingTab && !tabData ? (
        <SkeletonCard />
      ) : tab === 'products' ? (
        products.length === 0 ? (
          <EmptyState title={t('ui.items_sold', 'Items sold')} description={t('common.no_data', 'No product sales yet')} />
        ) : (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
            {products.map((p) => (
              <ListRow
                key={p.product_id}
                title={p.product_name}
                subtitle={`${p.units_sold} sold · ${t('profit.money_in', 'In')} ${money(p.total_revenue, i18n.language)} · ${t('profit.cost', 'Cost')} ${money(p.total_cogs, i18n.language)}`}
                trailing={
                  <span
                    className={`ak-body font-bold tabular-nums ${
                      p.gross_profit >= 0 ? 'text-ak-green' : 'text-ak-ink-2'
                    }`}
                  >
                    {money(p.gross_profit, i18n.language)}
                  </span>
                }
              />
            ))}
          </Card>
        )
      ) : tab === 'slow' ? (
        slowItems.length === 0 ? (
          <EmptyState title={t('ui.slow_stock', 'Slow stock')} description={t('common.no_data', 'No slow-moving stock')} />
        ) : (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
            {slowItems.map((item) => (
              <ListRow
                key={item.product_id}
                title={item.product_name}
                subtitle={`${item.quantity} in stock`}
                trailing={
                  <span className="ak-body font-semibold tabular-nums">
                    {money(Number(item.capital_tied_up || 0), i18n.language)}
                  </span>
                }
              />
            ))}
          </Card>
        )
      ) : tab === 'losses' ? (
        lossItems.length === 0 ? (
          <EmptyState title={t('profit.loss', 'Loss')} description={t('common.no_data', 'No stock loss recorded')} />
        ) : (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
            {lossItems.map((loss) => (
              <ListRow
                key={loss.id}
                title={loss.product?.name || 'Item'}
                subtitle={`${Math.abs(loss.quantity_change)} units · ${loss.notes || loss.type || ''}`}
                trailing={
                  <span className="ak-body font-semibold text-ak-ink-2 tabular-nums">
                    -{money(Number(loss.total_cost || 0), i18n.language)}
                  </span>
                }
              />
            ))}
          </Card>
        )
      ) : branchRows.length === 0 ? (
        <EmptyState title={t('ui.branches', 'Branches')} description={t('common.no_data', 'No branch data')} />
      ) : (
        <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
          {branchRows.map((bm) => (
            <ListRow
              key={bm.branch_id}
              title={bm.branch_name}
              subtitle={`${bm.stock_units} units · ${t('profit.money_in', 'In')} ${money(bm.revenue, i18n.language)}`}
              trailing={
                <span className="ak-body font-bold text-ak-green tabular-nums">
                  {money(bm.gross_profit, i18n.language)}
                </span>
              }
            />
          ))}
        </Card>
      )}
    </div>
  );
}
