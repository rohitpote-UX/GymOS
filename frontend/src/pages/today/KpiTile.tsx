import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface KpiTileProps {
  label: string;
  value: ReactNode;
  subline?: ReactNode;
  progressPct?: number | null;
  tone?: 'neutral' | 'green' | 'amber' | 'danger';
  to?: string;
  icon?: ReactNode;
}

const CHIP = {
  neutral: 'bg-ak-sunken text-ak-ink-2',
  green: 'bg-ak-green-tint text-ak-green',
  amber: 'bg-ak-amber-tint text-ak-amber',
  danger: 'bg-ak-danger-tint text-ak-danger',
};

const VALUE_COLOR = {
  neutral: 'text-ak-ink',
  green: 'text-ak-green',
  amber: 'text-ak-amber',
  danger: 'text-ak-danger',
};

export function KpiTile({
  label,
  value,
  subline,
  progressPct,
  tone = 'neutral',
  to,
  icon,
}: KpiTileProps) {
  const clamped = progressPct !== null && progressPct !== undefined
    ? Math.max(0, Math.min(100, progressPct))
    : null;

  const inner = (
    <div className={['h-full min-h-[112px] ak-card p-4 flex flex-col justify-between gap-2', to ? 'ak-card-hover' : ''].join(' ')}>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="ak-tiny font-semibold text-ak-muted truncate">{label}</div>
          {icon && <span className={['ak-chip w-8 h-8 rounded-[0.625rem]', CHIP[tone]].join(' ')} aria-hidden="true">{icon}</span>}
        </div>
        <div className={['font-display font-extrabold tabular-nums leading-tight tracking-tight text-[clamp(1.25rem,1.8vw,1.7rem)] whitespace-nowrap', VALUE_COLOR[tone]].join(' ')}>
          {value}
        </div>
      </div>

      <div className="space-y-1.5">
        {clamped !== null && (
          <div className="h-1.5 w-full rounded-full bg-ak-sunken overflow-hidden">
            <div
              className="h-full rounded-full bg-ak-green transition-[width] duration-300"
              style={{ width: `${Math.round(clamped)}%` }}
            />
          </div>
        )}
        {subline && <div className="ak-tiny text-ak-muted leading-snug">{subline}</div>}
      </div>
    </div>
  );

  if (!to) return inner;

  return (
    <Link
      to={to}
      className="block h-full rounded-[1.25rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
    >
      {inner}
    </Link>
  );
}
