import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLS: Record<ButtonVariant, string> = {
  primary: 'bg-ak-red-solid text-white hover:bg-ak-red-hover active:opacity-95 border border-transparent',
  secondary: 'bg-ak-surface text-ak-ink border border-ak-line hover:bg-ak-sunken',
  ghost: 'bg-transparent text-ak-ink-2 border border-transparent hover:bg-ak-sunken hover:text-ak-ink',
  danger: 'bg-ak-danger-tint text-[var(--ak-danger-pill-ink)] border border-ak-line hover:opacity-90',
};

const SIZE_CLS: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 text-[14px] rounded-xl',
  md: 'min-h-[44px] px-4 text-[15px] rounded-xl',
  lg: 'min-h-[52px] px-5 text-[16px] rounded-xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  type = 'button',
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2 font-semibold transition-colors cursor-pointer select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red focus-visible:ring-offset-2 focus-visible:ring-offset-ak-chalk',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLS[variant],
        SIZE_CLS[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : icon ? (
        <span className="inline-flex shrink-0" aria-hidden="true">{icon}</span>
      ) : null}
      {children}
    </button>
  );
}
