import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type IconButtonVariant = 'ghost' | 'surface' | 'sunken' | 'danger';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: 'sm' | 'md';
  badge?: number | boolean;
}

const VARIANT_CLS: Record<IconButtonVariant, string> = {
  ghost: 'bg-transparent text-ak-ink-2 hover:bg-ak-sunken hover:text-ak-ink border border-transparent',
  surface: 'bg-ak-surface text-ak-ink border border-ak-line hover:bg-ak-sunken',
  sunken: 'bg-ak-sunken text-ak-ink border border-ak-line hover:opacity-90',
  danger: 'bg-ak-danger-tint text-[var(--ak-danger-pill-ink)] border border-ak-line hover:opacity-90',
};

export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'sm',
  badge,
  type = 'button',
  className = '',
  ...rest
}: IconButtonProps) {
  const dims = size === 'md' ? 'w-12 h-12 min-w-[48px] min-h-[48px]' : 'w-11 h-11 min-w-[44px] min-h-[44px]';
  const showBadge = badge === true || (typeof badge === 'number' && badge > 0);

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={[
        'relative inline-flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red focus-visible:ring-offset-2 focus-visible:ring-offset-ak-chalk',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLS[variant],
        dims,
        className,
      ].join(' ')}
      {...rest}
    >
      <span className="inline-flex items-center justify-center" aria-hidden="true">{icon}</span>
      {showBadge && (
        <span className="absolute top-1.5 right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-ak-red-solid text-white text-[13px] font-bold leading-5 text-center">
          {typeof badge === 'number' ? (badge > 99 ? '99+' : badge) : ''}
        </span>
      )}
    </button>
  );
}
