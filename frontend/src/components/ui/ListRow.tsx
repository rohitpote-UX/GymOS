import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  divided?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

export function ListRow({
  title,
  subtitle,
  meta,
  leading,
  trailing,
  chevron = false,
  divided = false,
  disabled = false,
  onClick,
  className = '',
}: ListRowProps) {
  const baseClass = [
    'w-full min-h-[56px] px-4 py-3 flex items-center gap-3 text-left transition-colors',
    divided ? 'border-b border-ak-line last:border-b-0' : '',
    onClick ? 'hover:bg-ak-sunken cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ak-red disabled:opacity-50 disabled:cursor-not-allowed' : '',
    className,
  ].join(' ');

  const inner = (
    <>
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1">
        <div className="ak-body font-semibold text-ak-ink truncate">{title}</div>
        {subtitle && <div className="ak-tiny text-ak-muted truncate mt-0.5">{subtitle}</div>}
        {meta && <div className="ak-tiny text-ak-ink-2 mt-0.5">{meta}</div>}
      </div>
      {(trailing || chevron) && (
        <div className="shrink-0 flex items-center gap-2">
          {trailing}
          {chevron && <ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className={baseClass}>
        {inner}
      </button>
    );
  }
  return <div className={baseClass}>{inner}</div>;
}
