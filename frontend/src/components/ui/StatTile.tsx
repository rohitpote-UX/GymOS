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
    'rounded-2xl bg-ak-surface border border-ak-line p-4 text-left flex flex-col gap-1 transition-colors',
    onClick ? 'hover:bg-ak-sunken cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red' : '',
    className,
  ].join(' ');

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="ak-tiny font-semibold text-ak-muted truncate">{label}</span>
        {icon && <span className="text-ak-muted shrink-0" aria-hidden="true">{icon}</span>}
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
