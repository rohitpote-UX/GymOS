import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, RefreshCw, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatNumber, money, shortDate } from '../../lib/formatters';
import {
  Button, Card, EmptyState, HisaabStrip, IconButton, PageHeader,
  SkeletonCard, SkeletonRow, StatTile,
} from '../../components/ui';
import { BusinessBottomSections, BusinessOverview } from './BusinessOverview';
import { NewGymSteps } from './NewGymSteps';
import { SectionHeader } from './SectionHeader';
import { WorkCard } from './WorkCard';
import { useBusinessSnapshot } from './useBusinessSnapshot';
import { formatMethodSplit, useToday } from './useToday';

function formatUpdatedTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export default function TodayPage() {
  const { t, i18n } = useTranslation();
  const { user, activeBranch, activeBranchId, setActiveBranchId } = useAuth();
  const lang = i18n.language;

  const isOwner = user?.role === 'gym_owner' || user?.role === 'super_admin';
  const canViewBusiness = isOwner || user?.role === 'branch_manager';
  const branches = user?.branches ?? [];

  const [snapshotBranch, setSnapshotBranch] = useState<number | 'all' | null>(activeBranchId);
  useEffect(() => {
    setSnapshotBranch((prev) => (prev === 'all' ? 'all' : activeBranchId));
  }, [activeBranchId]);

  const { data: todayData, loading: todayLoading, error: todayError, retry: retryToday, markDone } = useToday(canViewBusiness ? 8 : 5);
  const { data: snapshot, loading: snapLoading, error: snapError, refresh: refreshSnapshot } = useBusinessSnapshot(snapshotBranch, canViewBusiness);

  const updatedTime = formatUpdatedTime(snapshot?.as_of);
  const dateText = shortDate(snapshot?.as_of || todayData?.date || new Date(), lang);
  const subtitleParts = [
    !isOwner || branches.length <= 1 ? activeBranch?.name : null,
    dateText,
    updatedTime ? t('today.updated_at', { time: updatedTime }) : null,
  ].filter(Boolean);

  const handleRefresh = () => {
    void retryToday();
    if (canViewBusiness) void refreshSnapshot();
  };

  const renderDoNowBlock = () => {
    if (todayLoading && !todayData) {
      return (
        <div className="rounded-2xl bg-ak-surface border border-ak-line divide-y divide-ak-line">
          <SkeletonRow /><SkeletonRow /><SkeletonRow />
        </div>
      );
    }
    if (todayError && !todayData) {
      return (
        <Card padding="md" className="text-center space-y-3">
          <p className="ak-small font-semibold text-ak-ink">{t('today.retry_load')}</p>
          <Button variant="primary" size="sm" onClick={() => void retryToday()}>
            {t('common.retry', 'Retry')}
          </Button>
        </Card>
      );
    }
    if (!todayData) return null;
    if (todayData.new_gym) return <NewGymSteps setup={todayData.setup} />;

    return (
      <div className="space-y-2.5">
        <SectionHeader
          title={t('today.do_now')}
          action={
            todayData.work_total > todayData.work.length ? (
              <Link
                to="/action-center"
                className="min-h-[44px] inline-flex items-center gap-1 ak-small font-semibold text-ak-red hover:underline"
              >
                <span>{t('today.see_all', { count: todayData.work_total })}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            ) : undefined
          }
        />
        {todayData.work.length === 0 ? (
          <EmptyState title={t('today.all_clear')} />
        ) : (
          <div className="space-y-2.5">
            {todayData.work.slice(0, 8).map((item, idx) => (
              <div key={item.id} className={idx >= 5 ? 'hidden lg:block' : undefined}>
                <WorkCard item={item} onDone={markDone} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const headerControls = (
    <div className="flex items-center gap-2">
      {isOwner && branches.length > 1 && (
        <select
          aria-label={t('shell.select_branch')}
          value={snapshotBranch === 'all' ? 'all' : String(snapshotBranch ?? '')}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'all') {
              setSnapshotBranch('all');
            } else {
              const id = Number(v);
              setSnapshotBranch(id);
              setActiveBranchId(id);
            }
          }}
          className="min-h-[44px] px-3 rounded-xl bg-ak-surface border border-ak-line ak-small font-semibold text-ak-ink focus:outline-none focus:border-ak-red cursor-pointer"
        >
          <option value="all">{t('today.all_branches')}</option>
          {branches.map((b) => (
            <option key={b.id} value={String(b.id)}>{b.name}</option>
          ))}
        </select>
      )}
      <IconButton
        label={t('common.retry', 'Refresh')}
        variant="surface"
        icon={<RefreshCw className={`w-4 h-4 ${snapLoading || todayLoading ? 'animate-spin' : ''}`} />}
        onClick={handleRefresh}
      />
    </div>
  );

  // Non-owner/manager roles (safety fallback if rendered directly) keep single-column Today
  if (!canViewBusiness) {
    const splitText = formatMethodSplit(todayData?.money.by_method, lang, t);
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        <PageHeader title={t('today.title')} subtitle={subtitleParts.join(' · ')} action={headerControls} />
        {todayLoading && !todayData ? (
          <div className="space-y-4"><SkeletonCard /><SkeletonCard /></div>
        ) : todayData ? (
          <>
            {todayData.money.visible && (
              <div className="space-y-1">
                <HisaabStrip
                  label={t('today.collected_today')}
                  amount={todayData.money.in_total}
                  action={<Link to="/payments" className="inline-flex"><Button variant="secondary" size="sm">{t('shell.money')}</Button></Link>}
                />
                <div className="ak-tiny text-ak-muted px-1 tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                  {splitText && <span>{splitText}</span>}
                  <span>{t('today.money_out')} {money(todayData.money.out_total, lang)} · {t('today.drawer_cash')} {money(todayData.money.expected_cash, lang)}</span>
                </div>
              </div>
            )}
            {renderDoNowBlock()}
            <Link to="/attendance" className="block">
              <StatTile label={t('today.inside_now')} value={formatNumber(todayData.inside_now)} hint={t('today.checkins_today', { count: todayData.checkins_today })} tone="green" icon={<Users className="w-5 h-5" />} />
            </Link>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      <PageHeader title={t('today.title')} subtitle={subtitleParts.join(' · ')} action={headerControls} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 lg:col-start-1 min-w-0">
          <BusinessOverview
            snapshot={snapshot}
            loading={snapLoading}
            error={snapError}
            onRetry={() => void refreshSnapshot()}
          />
        </div>

        <aside className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-6 space-y-4 min-w-0">
          {renderDoNowBlock()}

          {todayData && (
            <Link to="/attendance" className="block">
              <StatTile
                label={t('today.inside_now')}
                value={formatNumber(todayData.inside_now)}
                hint={t('today.checkins_today', { count: todayData.checkins_today })}
                tone="green"
                icon={<Users className="w-5 h-5" />}
              />
            </Link>
          )}

          <div className="flex justify-end">
            <Link
              to="/business"
              className="min-h-[44px] px-2 inline-flex items-center gap-1.5 ak-small font-semibold text-ak-muted hover:text-ak-ink"
            >
              <span>{t('today.business_numbers')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>

        <div className="lg:col-span-8 lg:col-start-1 min-w-0">
          <BusinessBottomSections
            snapshot={snapshot}
            onSelectBranch={(id) => {
              setSnapshotBranch(id);
              setActiveBranchId(id);
            }}
          />
        </div>
      </div>
    </div>
  );
}
