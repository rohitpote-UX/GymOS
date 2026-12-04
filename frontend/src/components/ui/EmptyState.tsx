import type { ReactNode } from 'react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'rounded-2xl bg-ak-surface border border-ak-line p-6 sm:p-8 flex flex-col items-center text-center gap-3',
        className,
      ].join(' ')}
    >
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-ak-sunken border border-ak-line flex items-center justify-center text-ak-muted" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="max-w-sm">
        <h3 className="ak-section text-ak-ink">{title}</h3>
        {description && <p className="ak-small text-ak-muted mt-1">{description}</p>}
      </div>
      {action ? (
        <div className="mt-1">{action}</div>
      ) : actionLabel && onAction ? (
        <div className="mt-1">
          <Button variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
