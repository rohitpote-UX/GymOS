import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { money } from '../../lib/formatters';

export interface HisaabStripProps {
  label: string;
  amount: number;
  collected?: number;
  pending?: number;
  progress?: number;
  action?: ReactNode;
  tone?: 'green' | 'amber' | 'red';
  className?: string;
}

const BAR_TONE = {
  green: 'bg-ak-green',
  amber: 'bg-ak-amber',
  red: 'bg-ak-red-solid',
};

export function HisaabStrip({
  label,
  amount,
  collected,
  pending,
  progress,
  action,
  tone = 'green',
  className = '',
}: HisaabStripProps) {
  const { t, i18n } = useTranslation();
  const hasSplit = collected !== undefined || pending !== undefined;
  const computedPct =
    progress !== undefined
      ? Math.max(0, Math.min(100, progress * 100))
      : collected !== undefined && pending !== undefined && collected + pending > 0
        ? (collected / (collected + pending)) * 100
        : null;

  return (
    <div className={['rounded-2xl bg-ak-surface border border-ak-line p-4 flex flex-col gap-3', className].join(' ')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="ak-tiny font-semibold text-ak-muted">{label}</div>
          <div className="ak-display text-ak-ink tabular-nums mt-0.5 leading-tight">
            {money(amount, i18n.language)}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {computedPct !== null && (
        <div className="h-2 w-full rounded-full bg-ak-sunken overflow-hidden" role="progressbar" aria-valuenow={Math.round(computedPct)} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={['h-full rounded-full transition-[width] duration-300', BAR_TONE[tone]].join(' ')}
            style={{ width: `${Math.round(computedPct)}%` }}
          />
        </div>
      )}

      {hasSplit && (
        <div className="flex items-center justify-between gap-4 ak-tiny tabular-nums">
          {collected !== undefined && (
            <span className="text-[var(--ak-green-pill-ink)] font-semibold">
              {t('ui.collected')}: {money(collected, i18n.language)}
            </span>
          )}
          {pending !== undefined && (
            <span className="text-[var(--ak-amber-pill-ink)] font-semibold ml-auto">
              {t('ui.pending')}: {money(pending, i18n.language)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
