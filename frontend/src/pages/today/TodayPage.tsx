import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatNumber, money, shortDate } from '../../lib/formatters';
import {
  Button, Card, EmptyState, HisaabStrip, PageHeader, SkeletonCard, SkeletonRow, StatTile,
} from '../../components/ui';
import { NewGymSteps } from './NewGymSteps';
import { WorkCard } from './WorkCard';
import { formatMethodSplit, useToday } from './useToday';

export default function TodayPage() {
  const { t, i18n } = useTranslation();
  const { user, activeBranch } = useAuth();
  const { data, loading, error, retry, markDone } = useToday();

  const canViewBusiness = user?.role === 'gym_owner' || user?.role === 'branch_manager' || user?.role === 'super_admin';
  const lang = i18n.language;

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
      <PageHeader
        title={t('today.title')}
        subtitle={
          activeBranch?.name
            ? `${activeBranch.name} · ${shortDate(data?.date || new Date(), lang)}`
            : shortDate(data?.date || new Date(), lang)
        }
      />

      {loading && !data ? (
        <div className="space-y-4">
          <SkeletonCard />
          <div className="rounded-2xl bg-ak-surface border border-ak-line divide-y divide-ak-line">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
          <SkeletonCard />
        </div>
      ) : error && !data ? (
        <Card padding="lg" className="text-center space-y-3">
          <p className="ak-body font-semibold text-ak-ink">{t('today.retry_load')}</p>
          <Button variant="primary" size="md" onClick={() => void retry()}>
            {t('common.retry', 'Retry')}
          </Button>
        </Card>
      ) : data ? (
        <>
          {data.money.visible && (
            <div className="space-y-1">
              <HisaabStrip
                label={t('today.collected_today')}
                amount={data.money.in_total}
                action={
                  <Link to="/payments">
                    <Button variant="secondary" size="sm">{t('shell.money')}</Button>
                  </Link>
                }
              />
              <div className="ak-tiny text-ak-muted px-1 tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                {formatMethodSplit(data.money.by_method, lang, t) && (
                  <span>{formatMethodSplit(data.money.by_method, lang, t)}</span>
                )}
                <span>
                  {t('today.money_out')} {money(data.money.out_total, lang)} · {t('today.drawer_cash')} {money(data.money.expected_cash, lang)}
                </span>
              </div>
            </div>
          )}

          {data.new_gym ? (
            <NewGymSteps setup={data.setup} />
          ) : (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="ak-section text-ak-ink">{t('today.do_now')}</h2>
                {data.work_total > data.work.length && (
                  <Link
                    to="/action-center"
                    className="min-h-[44px] inline-flex items-center gap-1 ak-small font-semibold text-ak-red hover:underline"
                  >
                    <span>{t('today.see_all', { count: data.work_total })}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}
              </div>

              {data.work.length === 0 ? (
                <EmptyState title={t('today.all_clear')} />
              ) : (
                <div className="space-y-2.5">
                  {data.work.map((item) => (
                    <WorkCard key={item.id} item={item} onDone={markDone} />
                  ))}
                </div>
              )}
            </section>
          )}

          <Link to="/attendance" className="block">
            <StatTile
              label={t('today.inside_now')}
              value={formatNumber(data.inside_now)}
              hint={t('today.checkins_today', { count: data.checkins_today })}
              tone="green"
              icon={<Users className="w-5 h-5" />}
            />
          </Link>

          {canViewBusiness && (
            <div className="pt-1 flex justify-end">
              <Link
                to="/business"
                className="min-h-[44px] px-2 inline-flex items-center gap-1.5 ak-small font-semibold text-ak-muted hover:text-ak-ink"
              >
                <span>{t('today.business_numbers')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
