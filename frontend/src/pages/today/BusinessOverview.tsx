import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, AlertCircle, AlertTriangle, CalendarClock, CheckCircle2, Coins, Package, Receipt, RefreshCw, Target, TrendingUp, UserPlus, Users, UserX, Wallet } from 'lucide-react';
import { formatNumber, money } from '../../lib/formatters';
import { Button, Card, DataTable, HisaabStrip, SkeletonCard, StatusPill, type Column } from '../../components/ui';
import { KpiTile } from './KpiTile';
import { MiniBarChart } from './MiniBarChart';
import { SectionHeader } from './SectionHeader';
import { TrendBadge } from './TrendBadge';
import type { BusinessSnapshotData } from './useBusinessSnapshot';
import { formatMethodSplit } from './useToday';

interface BusinessOverviewProps {
  snapshot: BusinessSnapshotData | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onSelectBranch?: (branchId: number) => void;
}

export function BusinessOverview({
  snapshot,
  loading,
  error,
  onRetry,
}: Omit<BusinessOverviewProps, 'onSelectBranch'>) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  if (loading && !snapshot) {
    return (
      <div className="space-y-6">
        <SkeletonCard />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <SkeletonCard /><SkeletonCard /><SkeletonCard />
          <SkeletonCard /><SkeletonCard /><SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <Card padding="lg" className="text-center space-y-3">
        <p className="ak-body font-semibold text-ak-ink">{t('today.retry_snapshot')}</p>
        <Button variant="primary" size="md" onClick={onRetry}>
          {t('common.retry', 'Retry')}
        </Button>
      </Card>
    );
  }

  if (!snapshot) return null;

  const { today, month, members, store, trend_30d, headline } = snapshot;
  const weekdayName = new Intl.DateTimeFormat(lang.startsWith('mr') ? 'mr-IN' : lang.startsWith('hi') ? 'hi-IN' : 'en-IN', { weekday: 'long' }).format(new Date(snapshot.as_of));

  const monthSameDayPct =
    month.collections_last_month_same_days > 0
      ? Math.round(((month.collections - month.collections_last_month_same_days) / month.collections_last_month_same_days) * 1000) / 10
      : null;

  const lastMonthProgress =
    month.collections_last_month_total > 0
      ? Math.round((month.collections / month.collections_last_month_total) * 100)
      : null;

  const splitText = formatMethodSplit(today.by_method, lang, t);

  const headlineStyle =
    headline.tone === 'alert'
      ? { cls: 'bg-ak-danger-tint border-ak-line text-[var(--ak-danger-pill-ink)]', Icon: AlertTriangle }
      : headline.tone === 'watch'
        ? { cls: 'bg-ak-amber-tint border-ak-line text-[var(--ak-amber-pill-ink)]', Icon: AlertCircle }
        : { cls: 'bg-ak-green-tint border-ak-line text-[var(--ak-green-pill-ink)]', Icon: CheckCircle2 };

  return (
    <div className="space-y-6">
      {/* Headline banner */}
      <div className={['rounded-2xl border px-4 py-3 flex items-center gap-2.5', headlineStyle.cls].join(' ')}>
        <headlineStyle.Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
        <p className="ak-small font-semibold leading-snug">
          {t(headline.key, {
            amount: money(headline.params.amount, lang),
            calls: formatNumber(headline.params.calls),
            udhar: money(headline.params.udhar, lang),
          })}
        </p>
      </div>

      {/* A. Today */}
      <section className="space-y-2">
        <HisaabStrip
          label={t('today.collected_today')}
          amount={today.in}
          action={
            <Link to="/payments" className="inline-flex">
              <Button variant="secondary" size="sm">{t('shell.money')}</Button>
            </Link>
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                {splitText && <span className="text-ak-ink-2">{splitText}</span>}
                <span>
                  {t('today.money_out')} {money(today.out, lang)} · {t('today.drawer_cash')} {money(today.expected_cash, lang)}
                </span>
              </div>
              <TrendBadge
                pct={today.vs_same_day_last_week_pct}
                context={t('today.vs_last_weekday', { day: weekdayName })}
              />
            </div>
          }
        />
      </section>

      {/* B. This month */}
      <section className="space-y-3">
        <SectionHeader title={t('today.sec_month')} subtitle={t('today.sec_month_sub')} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile
            label={t('today.collections')}
            value={money(Math.round(month.collections), lang)}
            to="/payments"
            icon={<Wallet className="w-4 h-4" />}
            progressPct={lastMonthProgress}
            subline={
              <div className="space-y-1">
                {lastMonthProgress !== null && (
                  <div>{t('today.pct_of_last_month', { pct: formatNumber(lastMonthProgress) })}</div>
                )}
                <TrendBadge pct={monthSameDayPct} context={t('today.vs_same_days')} />
              </div>
            }
          />
          <KpiTile
            label={t('today.expenses')}
            value={money(Math.round(month.expenses), lang)}
            to="/expenses"
            icon={<Receipt className="w-4 h-4" />}
          />
          <KpiTile
            label={t('today.approx_profit')}
            value={money(Math.round(month.profit), lang)}
            tone={month.profit >= 0 ? 'green' : 'danger'}
            to="/business"
            icon={<TrendingUp className="w-4 h-4" />}
            subline={store.enabled && month.store_profit !== 0 ? `${t('today.shop_title')}: +${money(month.store_profit, lang)}` : undefined}
          />
          <KpiTile
            label={t('today.udhar')}
            value={money(Math.round(month.udhar.total), lang)}
            tone={month.udhar.total > 0 ? 'amber' : 'neutral'}
            to="/pending-payments"
            icon={<Coins className="w-4 h-4" />}
            subline={
              month.udhar.overdue > 0
                ? t('today.overdue_hint', { amount: money(month.udhar.overdue, lang) })
                : undefined
            }
          />
        </div>
      </section>

      {/* C. Members */}
      <section className="space-y-3">
        <SectionHeader title={t('today.sec_members')} subtitle={t('today.sec_members_sub')} />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <KpiTile label={t('today.active_members')} value={formatNumber(members.active)} to="/members?status=active" icon={<Users className="w-4 h-4" />} />
          <KpiTile label={t('today.new_this_month')} value={formatNumber(members.new_this_month)} to="/members" icon={<UserPlus className="w-4 h-4" />} tone="green" />
          <KpiTile
            label={t('today.renewal_rate')}
            value={members.renewal_rate_30d === null ? '–' : `${formatNumber(members.renewal_rate_30d)}%`}
            tone={members.renewal_rate_30d !== null && members.renewal_rate_30d < 60 ? 'danger' : 'neutral'}
            to="/members"
            icon={<RefreshCw className="w-4 h-4" />}
          />
          <KpiTile
            label={t('today.ending_7d')}
            value={formatNumber(members.ending_7_days)}
            tone={members.ending_7_days > 0 ? 'amber' : 'neutral'}
            to="/members"
            icon={<CalendarClock className="w-4 h-4" />}
          />
          <KpiTile
            label={t('today.expired_30d')}
            value={formatNumber(members.expired_30_days_not_renewed)}
            tone={members.expired_30_days_not_renewed > 0 ? 'danger' : 'neutral'}
            to="/members?status=expired"
            icon={<UserX className="w-4 h-4" />}
          />
          <KpiTile
            label={t('today.visits_today')}
            value={formatNumber(members.visits_today)}
            tone="green"
            to="/attendance"
            icon={<Activity className="w-4 h-4" />}
            subline={t('today.visits_avg', { count: formatNumber(members.avg_daily_visits_30d) })}
          />
        </div>
      </section>

      {/* D. Last 30 days */}
      <section className="space-y-3">
        <SectionHeader title={t('today.sec_trend')} subtitle={t('today.sec_trend_sub')} />
        <MiniBarChart data={trend_30d} />
      </section>
    </div>
  );
}

export function BusinessBottomSections({
  snapshot,
  onSelectBranch,
}: {
  snapshot: BusinessSnapshotData | null;
  onSelectBranch?: (branchId: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  if (!snapshot) return null;

  const { growth, store, branches } = snapshot;
  const branchCols: Column<BusinessSnapshotData['branches'][number]>[] = [
    { key: 'name', header: t('today.branch_name'), render: (b) => b.name },
    { key: 'active', header: t('today.active_members'), align: 'right', render: (b) => formatNumber(b.active_members) },
    { key: 'collections', header: t('today.collections'), align: 'right', render: (b) => money(b.collections_month, lang) },
    { key: 'udhar', header: t('today.udhar'), align: 'right', render: (b) => money(b.udhar, lang) },
  ];

  return (
    <div className="space-y-6">
      {/* F. Growth and Shop */}
      <section className="space-y-3">
        <SectionHeader title={t('today.sec_growth_shop')} subtitle={t('today.sec_growth_shop_sub')} />
        <div className={['grid grid-cols-1 gap-3', store.enabled ? 'sm:grid-cols-2' : ''].join(' ')}>
          <Link to="/leads" className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red">
            <Card padding="md" className="h-full hover:bg-ak-sunken/70 transition-colors space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 ak-small font-bold text-ak-ink">
                  <Target className="w-4 h-4 text-ak-red" aria-hidden="true" />
                  {t('today.enquiries')}
                </span>
                <StatusPill status={growth.conversion_pct >= 20 ? 'active' : 'new'} label={t('today.conversion', { pct: formatNumber(growth.conversion_pct) })} />
              </div>
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                <div>
                  <div className="ak-title text-ak-ink">{formatNumber(growth.enquiries_month)}</div>
                  <div className="ak-tiny text-ak-muted">{t('today.enquiries')}</div>
                </div>
                <div>
                  <div className="ak-title text-ak-ink">{formatNumber(growth.trials_month)}</div>
                  <div className="ak-tiny text-ak-muted">{t('today.trials')}</div>
                </div>
                <div>
                  <div className="ak-title text-ak-green">{formatNumber(growth.converted_month)}</div>
                  <div className="ak-tiny text-ak-muted">{t('today.joined')}</div>
                </div>
              </div>
            </Card>
          </Link>

          {store.enabled && (
            <Link to="/inventory" className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red">
              <Card padding="md" className="h-full hover:bg-ak-sunken/70 transition-colors space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 ak-small font-bold text-ak-ink">
                    <Package className="w-4 h-4 text-ak-ink-2" aria-hidden="true" />
                    {t('today.shop_title')}
                  </span>
                  <span className="ak-tiny font-semibold text-ak-muted tabular-nums">
                    {t('today.sales_today')}: {money(store.sales_today ?? 0, lang)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusPill
                    status={(store.low_stock ?? 0) > 0 ? 'due' : 'active'}
                    label={`${t('today.low_stock_count')}: ${formatNumber(store.low_stock ?? 0)}`}
                    dot
                  />
                  <StatusPill
                    status={(store.expiring_30d ?? 0) > 0 ? 'expired' : 'paid'}
                    label={`${t('today.expiring_stock')}: ${formatNumber(store.expiring_30d ?? 0)}`}
                    dot
                  />
                </div>
              </Card>
            </Link>
          )}
        </div>
      </section>

      {/* G. Branches (multi-branch owner) */}
      {branches.length > 1 && (
        <section className="space-y-3">
          <SectionHeader title={t('today.sec_branches')} subtitle={t('today.sec_branches_sub')} />
          <DataTable
            columns={branchCols}
            data={branches}
            keyExtractor={(b) => b.id}
            onRowClick={onSelectBranch ? (b) => onSelectBranch(b.id) : undefined}
          />
        </section>
      )}
    </div>
  );
}
