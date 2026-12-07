import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BarChart3, CheckCircle2, Plus, Receipt, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/formatters';
import {
  Button,
  Card,
  HisaabStrip,
  PageHeader,
  SkeletonCard,
  StatTile,
  Tabs,
} from '../../components/ui';
import { AddExpenseSheet } from '../expenses/AddExpenseSheet';
import { TodayEntries } from './TodayEntries';
import { PaymentsList } from './PaymentsList';
import { RefundSheet } from './RefundSheet';
import { useMoneyToday, type MoneyEntry } from './useMoneyToday';

export default function MoneyHome() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, activeBranchId } = useAuth();

  const { data, loading, refresh } = useMoneyToday(activeBranchId);
  const [view, setView] = useState<'today' | 'all'>('today');
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<MoneyEntry | null>(null);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      const mId = searchParams.get('member_id');
      navigate(mId ? `/counter?member_id=${mId}` : '/counter', { replace: true });
    }
  }, [searchParams, navigate]);

  const perms = user?.permissions || [];
  const role = user?.role || '';
  const isBoss = role === 'super_admin' || role === 'gym_owner' || role === 'branch_manager';
  const canRefund = isBoss || perms.includes('payments.refund');
  const canVoid = isBoss || perms.includes('payments.collect') || canRefund;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('money.title', 'Money')}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setExpenseOpen(true)}
            >
              {t('money.add_expense', 'Add expense')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Receipt className="w-4 h-4" />}
              onClick={() => navigate('/counter')}
            >
              {t('money.take_fee', 'Take fee')}
            </Button>
          </div>
        }
      />

      {loading && !data ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data ? (
        <>
          <HisaabStrip
            label={t('money.in_drawer', 'In drawer')}
            amount={data.in_drawer}
            tone={data.in_drawer >= 0 ? 'green' : 'amber'}
            footer={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 ak-body-sm text-white/80 tabular-nums">
                <span>
                  {t('money.came_in', 'Came in')}: +{money(data.in, i18n.language)}
                </span>
                <span>
                  {t('money.went_out', 'Went out')}: -{money(data.out, i18n.language)}
                </span>
              </div>
            }
            action={
              <Link to="/cash-closing" className="inline-flex">
                <Button size="sm" variant={data.is_closed_today ? 'secondary' : 'primary'}>
                  {data.is_closed_today
                    ? t('money.closed_today', 'Closed')
                    : t('money.close_day', 'Close day')}
                </Button>
              </Link>
            }
          />

          {data.draft_expenses_count > 0 && (
            <Card variant="surface" padding="sm" className="flex items-center justify-between gap-3">
              <span className="ak-body text-ak-ink">
                {t('expenses.drafts_banner', '{{count}} recurring bill(s) to confirm', {
                  count: data.draft_expenses_count,
                })}
              </span>
              <Link to="/expenses">
                <Button size="sm" variant="secondary">
                  {t('expenses.confirm_bill', 'Review')}
                </Button>
              </Link>
            </Card>
          )}

          {/* Mode tiles (4 clean tiles, tabular numbers) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatTile
              label={t('money.cash_hand', 'Cash')}
              value={money(data.by_method.cash, i18n.language)}
            />
            <StatTile
              label={t('money.upi_bank', 'UPI')}
              value={money(data.by_method.upi, i18n.language)}
            />
            <StatTile
              label={t('money.card', 'Card')}
              value={money(data.by_method.card, i18n.language)}
            />
            <StatTile
              label={t('money.udhar_due', 'To collect')}
              value={money(data.udhar.amount, i18n.language)}
              hint={`${data.udhar.people_count} ${t('common.members', 'people')}`}
              tone={data.udhar.amount > 0 ? 'amber' : 'neutral'}
              onClick={() => navigate('/pending-payments')}
            />
          </div>

          {/* Shortcut strip */}
          <div className="grid grid-cols-3 gap-2">
            <Link to="/pending-payments">
              <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
                <Users className="w-4 h-4 text-ak-ink-2 shrink-0" />
                <span className="ak-body-sm font-medium text-ak-ink truncate">
                  {t('udhar.title', 'To collect')}
                </span>
              </Card>
            </Link>
            <Link to="/expenses">
              <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-ak-ink-2 shrink-0" />
                <span className="ak-body-sm font-medium text-ak-ink truncate">
                  {t('expenses.title', 'Expenses')}
                </span>
              </Card>
            </Link>
            <Link to="/reports">
              <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-ak-ink-2 shrink-0" />
                <span className="ak-body-sm font-medium text-ak-ink truncate">
                  {t('reports_home.title', 'Reports')}
                </span>
              </Card>
            </Link>
          </div>
        </>
      ) : null}

      <Tabs
        value={view}
        onChange={(k) => setView(k as 'today' | 'all')}
        items={[
          { value: 'today', label: t('money.today_entries', 'Today'), count: data?.entries.length },
          { value: 'all', label: t('money.all_payments', 'All payments') },
        ]}
      />

      {view === 'today' ? (
        <TodayEntries entries={data?.entries || []} onSelect={setSelectedEntry} />
      ) : (
        <PaymentsList branchId={activeBranchId} onSelectEntry={setSelectedEntry} />
      )}

      {data?.is_closed_today && view === 'today' && (
        <div className="flex items-center justify-center gap-1.5 ak-caption text-ak-ink-3 pt-1">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{t('money.closed_today', "Today's cash closed")}</span>
        </div>
      )}

      <AddExpenseSheet
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        onSaved={refresh}
      />

      <RefundSheet
        entry={selectedEntry}
        canRefund={canRefund}
        canVoid={canVoid}
        onClose={() => setSelectedEntry(null)}
        onDone={refresh}
      />
    </div>
  );
}
