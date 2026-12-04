import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface KpiTileProps {
  label: string;
  value: ReactNode;
  subline?: ReactNode;
  progressPct?: number | null;
  tone?: 'neutral' | 'green' | 'amber' | 'danger';
  to?: string;
}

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
}: KpiTileProps) {
  const clamped = progressPct !== null && progressPct !== undefined
    ? Math.max(0, Math.min(100, progressPct))
    : null;

  const inner = (
    <div className="h-full min-h-[104px] rounded-2xl bg-ak-surface border border-ak-line p-3.5 flex flex-col justify-between gap-2 hover:bg-ak-sunken/70 transition-colors">
      <div className="space-y-1">
        <div className="ak-tiny font-semibold text-ak-muted truncate">{label}</div>
        <div className={['ak-title font-bold tabular-nums leading-tight', VALUE_COLOR[tone]].join(' ')}>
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
      className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
    >
      {inner}
    </Link>
  );
}
