import type { ReactNode } from 'react';

export type StatTone = 'neutral' | 'green' | 'amber' | 'danger' | 'info';

export interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: StatTone;
  icon?: ReactNode;
  onClick?: () => void;
  className?: string;
}

const VALUE_TONE: Record<StatTone, string> = {
  neutral: 'text-ak-ink',
  green: 'text-ak-green',
  amber: 'text-ak-amber',
  danger: 'text-ak-danger',
  info: 'text-ak-info',
};

const CHIP_TONE: Record<StatTone, string> = {
  neutral: 'bg-ak-sunken text-ak-ink-2',
  green: 'bg-ak-green-tint text-ak-green',
  amber: 'bg-ak-amber-tint text-ak-amber',
  danger: 'bg-ak-danger-tint text-ak-danger',
  info: 'bg-ak-info-tint text-ak-info',
};

export function StatTile({
  label,
  value,
  hint,
  tone = 'neutral',
  icon,
  onClick,
  className = '',
}: StatTileProps) {
  const cls = [
    'ak-card p-4 text-left flex flex-col gap-1.5',
    onClick ? 'ak-card-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red' : '',
    className,
  ].join(' ');

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="ak-tiny font-semibold text-ak-muted truncate">{label}</span>
        {icon && <span className={['ak-chip', CHIP_TONE[tone]].join(' ')} aria-hidden="true">{icon}</span>}
      </div>
      <div className={['ak-title font-bold tabular-nums leading-tight', VALUE_TONE[tone]].join(' ')}>
        {value}
      </div>
      {hint && <div className="ak-tiny text-ak-muted truncate">{hint}</div>}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}
