import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, money } from '../../lib/formatters';
import { Card, EmptyState, ListRow, StatusPill } from '../../components/ui';

export interface ClosingRecord {
  id: number;
  closing_date: string;
  opening_cash: number | string;
  cash_collected: number | string;
  cash_expenses: number | string;
  expected_cash_in_hand: number | string;
  actual_cash_in_hand: number | string;
  cash_discrepancy: number | string;
  total_upi_collected: number | string;
  total_card_collected: number | string;
  status: string;
  notes?: string;
  closed_at?: string;
  closed_by?: { id: number; name: string };
}

interface Props {
  history: ClosingRecord[];
}

export const CloseHistory: React.FC<Props> = ({ history }) => {
  const { t, i18n } = useTranslation();

  if (history.length === 0) {
    return (
      <EmptyState
        title={t('cash.title', 'Past closings')}
        description={t('common.no_data', 'No previous cash closing records found')}
      />
    );
  }

  return (
    <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
      {history.map((item) => {
        const disc = Number(item.cash_discrepancy || 0);
        const absDisc = Math.abs(disc);
        const pill =
          disc === 0 ? (
            <StatusPill status="paid" label={t('cash.exact_match', 'Exact match')} />
          ) : disc < 0 ? (
            <StatusPill
              status="expired"
              label={t('cash.short_by', 'Short {{amount}}', {
                amount: money(absDisc, i18n.language),
              })}
            />
          ) : (
            <StatusPill
              status="due"
              label={t('cash.extra_by', 'Extra {{amount}}', {
                amount: money(absDisc, i18n.language),
              })}
            />
          );

        return (
          <ListRow
            key={item.id}
            title={formatDate(item.closing_date, i18n.language)}
            subtitle={`${item.closed_by?.name || 'Staff'} · ${t('cash.should_be', 'Expected')} ${money(Number(item.expected_cash_in_hand), i18n.language)}`}
            trailing={
              <div className="flex flex-col items-end gap-1">
                <span className="ak-body font-bold text-ak-ink tabular-nums">
                  {money(Number(item.actual_cash_in_hand), i18n.language)}
                </span>
                {pill}
              </div>
            }
          />
        );
      })}
    </Card>
  );
};

export default CloseHistory;
