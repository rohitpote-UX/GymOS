import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, RotateCcw } from 'lucide-react';
import { money } from '../../lib/formatters';
import { Card, EmptyState, ListRow } from '../../components/ui';
import type { MoneyEntry } from './useMoneyToday';

interface Props {
  entries: MoneyEntry[];
  onSelect: (entry: MoneyEntry) => void;
}

export const TodayEntries: React.FC<Props> = ({ entries, onSelect }) => {
  const { t, i18n } = useTranslation();

  if (entries.length === 0) {
    return (
      <EmptyState
        title={t('money.today_entries', 'Today')}
        description={t('money.nothing_today', 'No entries today yet')}
      />
    );
  }

  return (
    <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
      {entries.map((item) => {
        const timeStr = item.time
          ? new Date(item.time).toLocaleTimeString(
              i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN',
              { hour: '2-digit', minute: '2-digit' }
            )
          : '';
        const clickable = item.kind === 'payment' || item.kind === 'refund';

        return (
          <ListRow
            key={item.id}
            onClick={clickable ? () => onSelect(item) : undefined}
            chevron={clickable}
            leading={
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  item.is_minus ? 'bg-ak-sunken text-ak-ink-2' : 'bg-ak-green-tint text-ak-green'
                }`}
              >
                {item.kind === 'refund' ? (
                  <RotateCcw className="w-4 h-4" />
                ) : item.is_minus ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownLeft className="w-4 h-4" />
                )}
              </div>
            }
            title={item.title}
            subtitle={`${timeStr ? `${timeStr} · ` : ''}${item.subtitle} · ${item.method.toUpperCase()}`}
            trailing={
              <span
                className={`ak-body font-semibold tabular-nums ${
                  item.is_minus ? 'text-ak-ink-2' : 'text-ak-green'
                }`}
              >
                {item.is_minus
                  ? `-${money(Math.abs(item.amount), i18n.language)}`
                  : `+${money(item.amount, i18n.language)}`}
              </span>
            }
          />
        );
      })}
    </Card>
  );
};

export default TodayEntries;
