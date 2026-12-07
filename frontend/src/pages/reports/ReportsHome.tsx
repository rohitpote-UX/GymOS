import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { money } from '../../lib/formatters';
import { Button, Card, PageHeader, SkeletonCard } from '../../components/ui';
import { AllReports } from './AllReports';
import { QuestionCard } from './QuestionCard';
import {
  EarnedDetail,
  LeavingDetail,
  PlansDetail,
  StaffDetail,
  UnpaidDetail,
  type QuestionsResponse,
} from './QuestionDetails';

export default function ReportsHome() {
  const { t, i18n } = useTranslation();
  const { activeBranchId } = useAuth();

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<QuestionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [openQ, setOpenQ] = useState<string | null>('earned');
  const [showAll, setShowAll] = useState(false);

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get<QuestionsResponse>('/reports/questions', {
        params: {
          month,
          ...(activeBranchId ? { branch_id: activeBranchId } : {}),
        },
      });
      setData(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, month]);

  useEffect(() => {
    if (!showAll) {
      loadQuestions();
    }
  }, [loadQuestions, showAll]);

  const toggle = (key: string) => setOpenQ((prev) => (prev === key ? null : key));

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('reports_home.title', 'Reports')}
        action={
          <div className="flex items-center gap-2">
            {!showAll && (
              <input
                type="month"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                aria-label={t('ui.month', 'Month')}
                className="min-h-[40px] px-3 rounded-xl bg-ak-surface border border-ak-line ak-small text-ak-ink tabular-nums"
              />
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowAll((s) => !s)}
            >
              {showAll
                ? t('common.back', 'Back')
                : t('reports_home.all_reports', 'All reports')}
            </Button>
          </div>
        }
      />

      {showAll ? (
        <AllReports branchId={activeBranchId} />
      ) : loading && !data ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data ? (
        <div className="space-y-3">
          <QuestionCard
            question={t('reports_home.q_earned', 'Did we earn more this month than last?')}
            answer={money(data.earned.this_month, i18n.language)}
            hint={`${t('reports_home.last_month', 'Last month')}: ${money(data.earned.last_month, i18n.language)}`}
            expanded={openQ === 'earned'}
            onToggle={() => toggle('earned')}
          >
            <EarnedDetail data={data.earned} month={month} />
          </QuestionCard>

          <QuestionCard
            question={t('reports_home.q_unpaid', 'Who has not paid?')}
            answer={money(data.unpaid.total_due, i18n.language)}
            hint={t('money.people_count', '{{count}} people', { count: data.unpaid.top_10.length })}
            expanded={openQ === 'unpaid'}
            onToggle={() => toggle('unpaid')}
          >
            <UnpaidDetail data={data.unpaid} month={month} />
          </QuestionCard>

          <QuestionCard
            question={t('reports_home.q_leaving', 'Who is leaving soon?')}
            answer={String(data.leaving.ending_7_count)}
            hint={`7d: ${data.leaving.ending_7_count} · 30d: ${data.leaving.ended_30_count}`}
            expanded={openQ === 'leaving'}
            onToggle={() => toggle('leaving')}
          >
            <LeavingDetail data={data.leaving} month={month} />
          </QuestionCard>

          <QuestionCard
            question={t('reports_home.q_plans', 'Which plans sell?')}
            answer={
              data.plans_selling[0]
                ? `${data.plans_selling[0].plan_name} (${data.plans_selling[0].count})`
                : '0'
            }
            hint={
              data.plans_selling[0]
                ? money(data.plans_selling[0].amount, i18n.language)
                : undefined
            }
            expanded={openQ === 'plans'}
            onToggle={() => toggle('plans')}
          >
            <PlansDetail items={data.plans_selling} month={month} />
          </QuestionCard>

          {data.staff_collected !== null && (
            <QuestionCard
              question={t('reports_home.q_staff', 'How much did each person collect?')}
              answer={`${data.staff_collected.length} ${t('common.staff', 'staff')}`}
              expanded={openQ === 'staff'}
              onToggle={() => toggle('staff')}
            >
              <StaffDetail items={data.staff_collected} month={month} />
            </QuestionCard>
          )}

          {data.gst_enabled && (
            <Card variant="surface" padding="md" className="flex items-center justify-between gap-3">
              <div>
                <div className="ak-body font-semibold text-ak-ink">{t('ui.gst_summary', 'GST Summary')}</div>
                <div className="ak-small text-ak-muted">
                  {t('ui.collections_invoice_reconciliation_avail', 'Collections & invoice reconciliation available under All reports')}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setShowAll(true)}>
                {t('reports_home.all_reports', 'All reports')}
              </Button>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  );
}
