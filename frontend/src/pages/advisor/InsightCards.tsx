import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, Package, UserX } from 'lucide-react';
import { money } from '../../lib/formatters';

export interface AiInsightsData {
  revenue_delta: {
    current_month_collections: number;
    previous_month_collections: number;
    diff: number;
    percent_change: number;
    direction: 'increase' | 'decrease' | 'flat';
  };
  top_plans: Array<{ name: string; subscribers_count: number; total_revenue: number }>;
  churn_risks: Array<{ id: number; name: string; phone: string; reason: string; outstanding_balance: number }>;
  top_margin_products: Array<{ name: string; brand: string; selling_price: number; gross_margin_percent: number }>;
  branch_performance: Array<{ name: string; collections: number; operating_profit: number }>;
  expense_anomalies: Array<{ category: string; current_amount: number; previous_amount: number; growth_percent: number }>;
}

/** Three quick facts: this month's collections vs last, members likely to leave, best-margin products. */
export function InsightCards({ data }: { data: AiInsightsData }) {
  const { t } = useTranslation();
  const r = data.revenue_delta;
  const up = r.direction !== 'decrease';
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div className="ak-card p-4 space-y-1">
        <div className="flex items-center justify-between ak-small text-ak-muted">
          <span>{t('adv.collections', 'Collected this month')}</span>
          <span className="flex items-center gap-0.5 font-semibold text-ak-ink">
            {up ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            {up && r.percent_change > 0 ? '+' : ''}
            {r.percent_change}%
          </span>
        </div>
        <p className="tabular-nums text-2xl font-bold text-ak-ink">{money(r.current_month_collections)}</p>
        <p className="ak-tiny text-ak-muted">
          {t('adv.vs_last', 'Last month {{amount}}', { amount: money(r.previous_month_collections) })} ({r.diff >= 0 ? '+' : '−'}
          {money(Math.abs(r.diff))})
        </p>
      </div>

      <div className="ak-card p-4 space-y-1">
        <div className="flex items-center gap-1.5 ak-small text-ak-muted">
          <UserX size={16} /> {t('adv.risk', 'May not renew')}
        </div>
        <p className="tabular-nums text-2xl font-bold text-ak-ink">
          {t('adv.members_n', '{{count}} members', { count: data.churn_risks.length })}
        </p>
        <div className="space-y-0.5">
          {data.churn_risks.slice(0, 2).map((m) => (
            <p key={m.id} className="ak-tiny text-ak-ink-2 flex justify-between gap-2">
              <span className="truncate">{m.name}</span>
              <span className="text-ak-muted truncate">{m.reason}</span>
            </p>
          ))}
        </div>
      </div>

      <div className="ak-card p-4 space-y-1">
        <div className="flex items-center gap-1.5 ak-small text-ak-muted">
          <Package size={16} /> {t('adv.margin', 'Best profit in shop')}
        </div>
        {data.top_margin_products.length === 0 ? (
          <p className="ak-small text-ak-muted">{t('adv.no_sales', 'No shop sales yet')}</p>
        ) : (
          data.top_margin_products.slice(0, 3).map((p, i) => (
            <p key={i} className="ak-small text-ak-ink flex justify-between gap-2">
              <span className="truncate">{p.name}</span>
              <span className="tabular-nums font-semibold">{t('adv.margin_pct', '{{pct}}% profit', { pct: p.gross_margin_percent })}</span>
            </p>
          ))
        )}
      </div>
    </div>
  );
}
