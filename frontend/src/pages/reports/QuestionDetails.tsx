import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { formatDate, money } from '../../lib/formatters';
import { Button, Card, ListRow } from '../../components/ui';
import { Bars } from './charts/Bars';
import { Line } from './charts/Line';
import { downloadCsv } from './csv';

export interface QuestionsResponse {
  month: string;
  gst_enabled: boolean;
  earned: {
    this_month: number;
    last_month: number;
    collections: number;
    refunds: number;
    expenses: number;
    net_profit: number;
    daily_trend: Array<{ date: string; day: string; amount: number }>;
  };
  unpaid: {
    total_due: number;
    membership_due: number;
    store_due: number;
    top_10: Array<{ id: number; member_code: string; phone: string; name: string; outstanding_balance: number }>;
  };
  leaving: {
    ending_7_count: number;
    ended_30_count: number;
    items: Array<{ member_id: number; name: string; phone: string; member_code: string; plan_name: string; end_date: string }>;
  };
  plans_selling: Array<{ plan_id: number; plan_name: string; count: number; amount: number }>;
  staff_collected: Array<{ user_id: number; name: string; cash: number; digital: number; total: number }> | null;
}

export const EarnedDetail: React.FC<{ data: QuestionsResponse['earned']; month: string }> = ({ data, month }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-4">
      <Line
        ariaLabel={t('reports_home.q_earned', 'Daily collections chart')}
        points={data.daily_trend.map((d) => ({ label: d.day, value: d.amount }))}
      />
      <Card variant="sunken" padding="none" className="divide-y divide-ak-line">
        <ListRow
          title={t('reports_home.last_month', 'Last month')}
          trailing={<span className="ak-body tabular-nums">{money(data.last_month, i18n.language)}</span>}
        />
        <ListRow
          title={t('money.came_in', 'Came in')}
          trailing={<span className="ak-body text-ak-green tabular-nums">+{money(data.collections, i18n.language)}</span>}
        />
        <ListRow
          title={t('money.went_out', 'Expenses & refunds')}
          trailing={<span className="ak-body tabular-nums">-{money(data.expenses + data.refunds, i18n.language)}</span>}
        />
        <ListRow
          title={t('profit.profit', 'Net profit')}
          trailing={<span className="ak-body font-bold tabular-nums">{money(data.net_profit, i18n.language)}</span>}
        />
      </Card>
      <Button
        size="sm"
        variant="secondary"
        icon={<Download className="w-4 h-4" />}
        onClick={() =>
          downloadCsv(
            `earned_${month}.csv`,
            ['Date', 'Collections'],
            data.daily_trend.map((d) => [d.date, d.amount])
          )
        }
      >
        {t('reports_home.download_csv', 'Download CSV')}
      </Button>
    </div>
  );
};

export const UnpaidDetail: React.FC<{ data: QuestionsResponse['unpaid']; month: string }> = ({ data, month }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4 ak-small text-ak-muted tabular-nums">
        <span>{t('ui.membership_due', 'Membership due:')} {money(data.membership_due, i18n.language)}</span>
        <span>{t('ui.store_due', 'Store due:')} {money(data.store_due, i18n.language)}</span>
      </div>
      {data.top_10.length > 0 && (
        <Card variant="sunken" padding="none" className="divide-y divide-ak-line">
          {data.top_10.map((m) => (
            <ListRow
              key={m.id}
              title={m.name}
              subtitle={m.phone}
              trailing={<span className="ak-body font-semibold tabular-nums">{money(m.outstanding_balance, i18n.language)}</span>}
            />
          ))}
        </Card>
      )}
      <div className="flex flex-wrap gap-2">
        <Link to="/pending-payments">
          <Button size="sm" variant="primary">{t('reports_home.open_udhar', 'Open To collect')}</Button>
        </Link>
        <Button
          size="sm"
          variant="secondary"
          icon={<Download className="w-4 h-4" />}
          onClick={() =>
            downloadCsv(
              `unpaid_${month}.csv`,
              ['Code', 'Name', 'Phone', 'Due'],
              data.top_10.map((m) => [m.member_code, m.name, m.phone, m.outstanding_balance])
            )
          }
        >
          {t('reports_home.download_csv', 'Download CSV')}
        </Button>
      </div>
    </div>
  );
};

export const LeavingDetail: React.FC<{ data: QuestionsResponse['leaving']; month: string }> = ({ data, month }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-3">
      {data.items.length > 0 && (
        <Card variant="sunken" padding="none" className="divide-y divide-ak-line">
          {data.items.map((item, idx) => (
            <ListRow
              key={`${item.member_id}-${idx}`}
              title={item.name}
              subtitle={`${item.plan_name} · ${item.phone}`}
              trailing={<span className="ak-small text-ak-ink-2 tabular-nums">{formatDate(item.end_date, i18n.language)}</span>}
            />
          ))}
        </Card>
      )}
      <div className="flex flex-wrap gap-2">
        <Link to="/action-center">
          <Button size="sm" variant="primary">{t('reports_home.open_reminders', 'Open reminders')}</Button>
        </Link>
        <Button
          size="sm"
          variant="secondary"
          icon={<Download className="w-4 h-4" />}
          onClick={() =>
            downloadCsv(
              `leaving_${month}.csv`,
              ['Code', 'Name', 'Phone', 'Plan', 'End date'],
              data.items.map((m) => [m.member_code, m.name, m.phone, m.plan_name, m.end_date])
            )
          }
        >
          {t('reports_home.download_csv', 'Download CSV')}
        </Button>
      </div>
    </div>
  );
};

export const PlansDetail: React.FC<{ items: QuestionsResponse['plans_selling']; month: string }> = ({ items, month }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-3">
      <Bars
        ariaLabel={t('reports_home.q_plans', 'Plans selling bar chart')}
        data={items.slice(0, 8).map((p) => ({
          label: p.plan_name,
          value: p.amount,
          hint: `${p.count}`,
        }))}
      />
      {items.length > 0 && (
        <Card variant="sunken" padding="none" className="divide-y divide-ak-line">
          {items.map((p) => (
            <ListRow
              key={p.plan_id}
              title={p.plan_name}
              subtitle={`${p.count} sold`}
              trailing={<span className="ak-body font-semibold tabular-nums">{money(p.amount, i18n.language)}</span>}
            />
          ))}
        </Card>
      )}
      <Button
        size="sm"
        variant="secondary"
        icon={<Download className="w-4 h-4" />}
        onClick={() =>
          downloadCsv(
            `plans_${month}.csv`,
            ['Plan', 'Count', 'Amount'],
            items.map((p) => [p.plan_name, p.count, p.amount])
          )
        }
      >
        {t('reports_home.download_csv', 'Download CSV')}
      </Button>
    </div>
  );
};

export const StaffDetail: React.FC<{
  items: NonNullable<QuestionsResponse['staff_collected']>;
  month: string;
}> = ({ items, month }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-3">
      <Card variant="sunken" padding="none" className="divide-y divide-ak-line">
        {items.map((s) => (
          <ListRow
            key={s.user_id}
            title={s.name}
            subtitle={`${t('money.cash_hand', 'Cash')} ${money(s.cash, i18n.language)} · ${t('money.upi_bank', 'Digital')} ${money(s.digital, i18n.language)}`}
            trailing={<span className="ak-body font-bold tabular-nums">{money(s.total, i18n.language)}</span>}
          />
        ))}
      </Card>
      <Button
        size="sm"
        variant="secondary"
        icon={<Download className="w-4 h-4" />}
        onClick={() =>
          downloadCsv(
            `staff_${month}.csv`,
            ['Staff', 'Cash', 'Digital', 'Total'],
            items.map((s) => [s.name, s.cash, s.digital, s.total])
          )
        }
      >
        {t('reports_home.download_csv', 'Download CSV')}
      </Button>
    </div>
  );
};
