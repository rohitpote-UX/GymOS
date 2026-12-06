import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { formatDate, money } from '../../lib/formatters';
import { Button, Card, EmptyState, ListRow, SkeletonCard } from '../../components/ui';

interface AgingInvoice {
  id: number;
  invoice_number: string;
  member_name: string;
  phone?: string;
  due_date: string;
  balance_due: number;
  days_overdue: number;
}

interface AgingBucket {
  label: string;
  count: number;
  amount: number;
  invoices: AgingInvoice[];
}

interface AgingReport {
  total_outstanding: number;
  total_overdue: number;
  total_invoices_count: number;
  buckets: Record<string, AgingBucket>;
}

const BUCKET_ORDER = ['1_to_7', '8_to_30', '31_to_60', 'over_60', 'not_due'];

export const AgingView: React.FC<{ branchId?: number | null }> = ({ branchId }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [report, setReport] = useState<AgingReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [openKey, setOpenKey] = useState<string | null>('1_to_7');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await api.get<AgingReport>('/pending-payments/aging', {
          params: branchId ? { branch_id: branchId } : undefined,
        });
        if (active) setReport(res.data);
      } catch (err) {
        if (active) toast.error(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [branchId]);

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!report || report.total_invoices_count === 0) {
    return (
      <EmptyState
        title={t('udhar.aging', 'Aging')}
        description={t('udhar.all_clear', 'All fees paid. No pending dues.')}
      />
    );
  }

  return (
    <div className="space-y-3">
      <Card variant="surface" padding="md" className="flex items-center justify-between">
        <span className="ak-small text-ak-muted">{t('udhar.late', 'Late')}</span>
        <span className="ak-h2 font-bold text-ak-ink tabular-nums">
          {money(report.total_overdue, i18n.language)}
        </span>
      </Card>

      {BUCKET_ORDER.map((key) => {
        const b = report.buckets?.[key];
        if (!b || b.count === 0) return null;
        const expanded = openKey === key;
        return (
          <Card key={key} variant="surface" padding="none" className="overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenKey(expanded ? null : key)}
              className="w-full p-4 flex items-center justify-between text-left hover:bg-ak-sunken/50 cursor-pointer"
            >
              <div>
                <div className="ak-body font-semibold text-ak-ink">{b.label}</div>
                <div className="ak-tiny text-ak-muted tabular-nums">
                  {b.count} {t('common.invoices', 'bills')}
                </div>
              </div>
              <span className="ak-h3 font-bold text-ak-ink tabular-nums">
                {money(b.amount, i18n.language)}
              </span>
            </button>
            {expanded && (
              <div className="divide-y divide-ak-line border-t border-ak-line">
                {b.invoices.map((inv) => (
                  <ListRow
                    key={inv.id}
                    title={inv.member_name}
                    subtitle={`${inv.invoice_number} · ${formatDate(inv.due_date, i18n.language)}`}
                    trailing={
                      <div className="flex items-center gap-2">
                        <span className="ak-body font-semibold text-ak-ink tabular-nums">
                          {money(inv.balance_due, i18n.language)}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => navigate(`/counter?invoice_id=${inv.id}`)}
                        >
                          {t('money.take_fee', 'Take fee')}
                        </Button>
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
};

export default AgingView;
