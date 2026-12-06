import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { formatDate, money } from '../../lib/formatters';
import { Card, EmptyState, ListRow, SkeletonCard } from '../../components/ui';

interface DiscountAuditRow {
  id: number;
  discount_amount: number;
  reason?: string;
  created_at: string;
  user?: { id: number; name: string };
  approver?: { id: number; name: string } | null;
  invoice?: {
    id: number;
    invoice_number: string;
    member?: { id: number; first_name: string; last_name?: string };
  };
}

export const DiscountsView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [total, setTotal] = useState(0);
  const [audits, setAudits] = useState<DiscountAuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await api.get<{
          total_discount_granted: number;
          audits: { data: DiscountAuditRow[] };
        }>('/pending-payments/discounts');
        if (active) {
          setTotal(Number(res.data.total_discount_granted || 0));
          setAudits(res.data.audits?.data || []);
        }
      } catch (err) {
        if (active) toast.error(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Card variant="surface" padding="md" className="flex items-center justify-between">
        <span className="ak-small text-ak-muted">{t('udhar.discounts', 'Discounts given')}</span>
        <span className="ak-h2 font-bold text-ak-ink tabular-nums">
          {money(total, i18n.language)}
        </span>
      </Card>

      {audits.length === 0 ? (
        <EmptyState
          title={t('udhar.discounts', 'Discounts')}
          description={t('common.no_data', 'No discounts recorded')}
        />
      ) : (
        <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
          {audits.map((row) => {
            const memberName = row.invoice?.member
              ? `${row.invoice.member.first_name} ${row.invoice.member.last_name || ''}`.trim()
              : row.invoice?.invoice_number || 'Member';
            const staffNote = [row.user?.name, row.reason].filter(Boolean).join(' · ');
            return (
              <ListRow
                key={row.id}
                title={memberName}
                subtitle={`${formatDate(row.created_at, i18n.language)}${staffNote ? ` · ${staffNote}` : ''}`}
                trailing={
                  <span className="ak-body font-semibold text-ak-ink tabular-nums">
                    -{money(row.discount_amount, i18n.language)}
                  </span>
                }
              />
            );
          })}
        </Card>
      )}
    </div>
  );
};

export default DiscountsView;
