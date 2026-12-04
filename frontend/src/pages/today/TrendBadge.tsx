import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../lib/formatters';

interface TrendBadgeProps {
  pct: number | null;
  context?: string;
  /** True when rising values are undesirable (e.g. expenses) */
  invertTone?: boolean;
}

export function TrendBadge({ pct, context, invertTone = false }: TrendBadgeProps) {
  const { t } = useTranslation();
  if (pct === null || isNaN(pct)) return null;

  const isUp = pct > 0;
  const isFlat = pct === 0;
  const isGood = isFlat ? null : invertTone ? !isUp : isUp;

  const toneCls =
    isGood === null
      ? 'bg-ak-sunken text-ak-muted'
      : isGood
        ? 'bg-ak-green-tint text-[var(--ak-green-pill-ink)]'
        : 'bg-ak-danger-tint text-[var(--ak-danger-pill-ink)]';

  const absPct = Math.abs(pct);
  const label = isUp
    ? t('today.trend_up', { pct: formatNumber(absPct) })
    : t('today.trend_down', { pct: formatNumber(absPct) });

  return (
    <span className="inline-flex items-center flex-wrap gap-1.5 ak-tiny">
      <span className={['inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-semibold tabular-nums', toneCls].join(' ')}>
        {isUp ? (
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </span>
      {context && <span className="text-ak-muted">{context}</span>}
    </span>
  );
}
