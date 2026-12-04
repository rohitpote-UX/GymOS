import type { KeyboardEvent } from 'react';
import { formatNumber } from '../../lib/formatters';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  fullWidth = false,
  ariaLabel,
  className = '',
}: TabsProps<T>) {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((i) => i.value === value);
    if (idx < 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(items[(idx + 1) % items.length].value);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(items[(idx - 1 + items.length) % items.length].value);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={[
        'inline-flex items-center gap-1 p-1 rounded-xl bg-ak-sunken border border-ak-line overflow-x-auto max-w-full',
        fullWidth ? 'w-full flex' : '',
        className,
      ].join(' ')}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={[
              'min-h-[44px] px-3.5 py-2 rounded-lg ak-small font-semibold whitespace-nowrap transition-colors cursor-pointer select-none',
              'inline-flex items-center justify-center gap-1.5',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red',
              fullWidth ? 'flex-1' : '',
              active
                ? 'bg-ak-surface text-ak-ink border border-ak-line shadow-xs'
                : 'text-ak-ink-2 border border-transparent hover:text-ak-ink',
            ].join(' ')}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className={['ak-tiny tabular-nums px-1.5 py-0.5 rounded-full', active ? 'bg-ak-sunken text-ak-ink' : 'text-ak-muted'].join(' ')}>
                {formatNumber(item.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
