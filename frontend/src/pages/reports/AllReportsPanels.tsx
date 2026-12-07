import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownToLine } from 'lucide-react';
import { money } from '../../lib/formatters';
import { Button, Card, ListRow, StatTile } from '../../components/ui';

export const LegacyReportBody: React.FC<{
  tab: string;
  data: any;
  onExport: (type: string) => void;
}> = ({ tab, data, onExport }) => {
  const { t } = useTranslation();
  const { i18n } = useTranslation();

  if (tab === 'export') {
    const exportsList = [
      { type: 'members', label: 'Members CSV' },
      { type: 'payments', label: 'Payments CSV' },
      { type: 'expenses', label: 'Expenses CSV' },
      { type: 'leads', label: 'Leads CSV' },
      { type: 'dues', label: 'Dues CSV' },
    ];
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {exportsList.map((ex) => (
          <Card key={ex.type} variant="surface" padding="md" className="flex items-center justify-between gap-3">
            <span className="ak-body font-medium text-ak-ink">{ex.label}</span>
            <Button
              size="sm"
              variant="secondary"
              icon={<ArrowDownToLine className="w-4 h-4" />}
              onClick={() => onExport(ex.type)}
            >
              {t('ui.download', 'Download')}
            </Button>
          </Card>
        ))}
      </div>
    );
  }

  if (!data) return null;

  if (tab === 'daily') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatTile label={t('ui.collections', 'Collections')} value={money(data.collections || 0, i18n.language)} tone="green" />
          <StatTile label={t('ui.expenses', 'Expenses')} value={money(data.expenses || 0, i18n.language)} />
          <StatTile label={t('ui.net_cash_flow', 'Net cash flow')} value={money(data.net_cash_flow || 0, i18n.language)} />
        </div>
        <Card variant="surface" padding="none" className="divide-y divide-ak-line">
          {['cash', 'upi', 'card', 'bank_transfer', 'cheque'].map((m) => (
            <ListRow
              key={m}
              title={m.replace('_', ' ')}
              trailing={<span className="ak-body tabular-nums">{money(data.collections_by_method?.[m] || 0, i18n.language)}</span>}
            />
          ))}
        </Card>
      </div>
    );
  }

  if (tab === 'monthly') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile label={t('ui.collections', 'Collections')} value={money(data.total_collections || 0, i18n.language)} tone="green" />
        <StatTile label={t('ui.expenses', 'Expenses')} value={money(data.total_expenses || 0, i18n.language)} />
        <StatTile label={t('ui.net_profit', 'Net profit')} value={money(data.net_operating_profit || 0, i18n.language)} />
      </div>
    );
  }

  if (tab === 'memberships') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile label={t('ui.active', 'Active')} value={String(data.total_active || 0)} />
          <StatTile label={t('ui.expiring_7d', 'Expiring 7d')} value={String(data.expiring_7_days_count || 0)} tone="amber" />
          <StatTile label={t('ui.expiring_15d', 'Expiring 15d')} value={String(data.expiring_15_days_count || 0)} />
          <StatTile label={t('ui.frozen', 'Frozen')} value={String(data.total_frozen || 0)} />
        </div>
        {data.expiring_7_days_list?.length > 0 && (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line">
            {data.expiring_7_days_list.map((r: any) => (
              <ListRow
                key={r.id}
                title={`${r.member?.first_name || ''} ${r.member?.last_name || ''}`.trim()}
                subtitle={`${r.plan?.name || ''} · ${r.member?.phone || ''}`}
                trailing={<span className="ak-small text-ak-muted tabular-nums">{r.end_date}</span>}
              />
            ))}
          </Card>
        )}
      </div>
    );
  }

  if (tab === 'attendance') {
    return (
      <div className="space-y-4">
        <Card variant="surface" padding="none" className="divide-y divide-ak-line">
          {Object.entries(data.peak_hours || {}).map(([slot, count]: [string, any]) => (
            <ListRow key={slot} title={slot} trailing={<span className="ak-body font-bold tabular-nums">{count}</span>} />
          ))}
        </Card>
        {data.inactive_members_sample?.length > 0 && (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line">
            {data.inactive_members_sample.map((m: any) => (
              <ListRow
                key={m.id}
                title={`${m.first_name} ${m.last_name || ''}`.trim()}
                subtitle={m.phone}
                trailing={<span className="ak-small text-ak-muted">{m.active_membership?.plan?.name || 'Active'}</span>}
              />
            ))}
          </Card>
        )}
      </div>
    );
  }

  if (tab === 'dues') {
    return (
      <div className="space-y-4">
        <StatTile label={t('ui.total_due', 'Total due')} value={money(data.total_dues_amount || 0, i18n.language)} tone="amber" />
        <Card variant="surface" padding="none" className="divide-y divide-ak-line">
          {(data.members || []).map((m: any) => (
            <ListRow
              key={m.id}
              title={`${m.first_name} ${m.last_name || ''}`.trim()}
              subtitle={m.phone}
              trailing={<span className="ak-body font-semibold tabular-nums">{money(m.outstanding_balance || 0, i18n.language)}</span>}
            />
          ))}
        </Card>
      </div>
    );
  }

  if (tab === 'aging') {
    const buckets = Object.values(data.buckets || {}) as Array<{ label: string; count: number; amount: number }>;
    return (
      <Card variant="surface" padding="none" className="divide-y divide-ak-line">
        {buckets.map((b, i) => (
          <ListRow
            key={i}
            title={b.label}
            subtitle={`${b.count} bills`}
            trailing={<span className="ak-body font-semibold tabular-nums">{money(b.amount || 0, i18n.language)}</span>}
          />
        ))}
      </Card>
    );
  }

  if (tab === 'discounts') {
    return (
      <Card variant="surface" padding="none" className="divide-y divide-ak-line">
        {(data.audits || []).map((a: any) => (
          <ListRow
            key={a.id}
            title={`${a.member?.first_name || ''} ${a.member?.last_name || ''}`.trim() || 'Member'}
            subtitle={`${a.staff?.name || 'Staff'} · ${a.reason || ''}`}
            trailing={<span className="ak-body font-semibold tabular-nums">-{money(a.discount_amount || 0, i18n.language)}</span>}
          />
        ))}
      </Card>
    );
  }

  if (tab === 'reconciliation') {
    const s = data.summary || {};
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label={t('ui.billed', 'Billed')} value={money(s.invoiced_sales || 0, i18n.language)} />
        <StatTile label={t('ui.collected', 'Collected')} value={money(s.cash_collections || 0, i18n.language)} tone="green" />
        <StatTile label={t('ui.uncollected', 'Uncollected')} value={money(s.net_variance || 0, i18n.language)} tone="amber" />
        <StatTile label={t('ui.efficiency', 'Efficiency')} value={`${s.collection_efficiency || 100}%`} />
      </div>
    );
  }

  if (tab === 'branches') {
    return (
      <Card variant="surface" padding="none" className="divide-y divide-ak-line">
        {(data.matrix || []).map((b: any) => (
          <ListRow
            key={b.branch_id}
            title={b.name}
            subtitle={`${b.active_members} active · Expenses ${money(b.expenses || 0, i18n.language)}`}
            trailing={<span className="ak-body font-bold tabular-nums">{money(b.net_profit || 0, i18n.language)}</span>}
          />
        ))}
      </Card>
    );
  }

  return null;
};
