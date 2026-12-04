import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'surface' | 'sunken' | 'outline' | 'hero';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const VARIANT_CLS = {
  surface: 'ak-card',
  hero: 'ak-iron ak-hero text-ak-ink',
  sunken: 'bg-ak-sunken border border-ak-line',
  outline: 'bg-transparent border border-ak-line',
};

const PAD_CLS = {
  none: '',
  sm: 'p-3',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export function Card({
  variant = 'surface',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[1.25rem] transition-colors',
        VARIANT_CLS[variant],
        PAD_CLS[padding],
        interactive ? 'ak-card-hover cursor-pointer' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className = '' }: CardHeaderProps) {
  return (
    <div className={['flex items-start justify-between gap-3 mb-3', className].join(' ')}>
      <div className="min-w-0">
        <h3 className="ak-section text-ak-ink">{title}</h3>
        {subtitle && <p className="ak-tiny text-ak-muted mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Divider({ className = '' }: { className?: string }) {
  return <hr className={['border-0 border-t border-ak-line my-0', className].join(' ')} />;
}
