import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'children'> {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  containerClassName?: string;
  children?: ReactNode;
}

export function Field({
  label,
  id,
  hint,
  error,
  required,
  prefix,
  suffix,
  containerClassName = '',
  className = '',
  children,
  ...inputProps
}: FieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const msgId = `${fieldId}-msg`;

  return (
    <div className={['flex flex-col gap-1.5', containerClassName].join(' ')}>
      <label htmlFor={fieldId} className="ak-small font-semibold text-ak-ink-2">
        {label}
        {required && <span className="text-ak-red ml-0.5" aria-hidden="true">*</span>}
      </label>

      {children ? (
        children
      ) : (
        <div
          className={[
            'flex items-center gap-2 min-h-[48px] px-3.5 rounded-xl bg-ak-surface border transition-colors',
            error ? 'border-ak-danger focus-within:ring-2 focus-within:ring-ak-danger/30' : 'border-ak-line focus-within:border-ak-red focus-within:ring-2 focus-within:ring-ak-red/20',
          ].join(' ')}
        >
          {prefix && <span className="text-ak-muted shrink-0 inline-flex items-center">{prefix}</span>}
          <input
            id={fieldId}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error || hint ? msgId : undefined}
            className={[
              'w-full min-w-0 bg-transparent text-ak-ink placeholder:text-ak-muted',
              'text-[16px] sm:text-[15px] leading-snug focus:outline-none py-2.5',
              'disabled:opacity-60 disabled:cursor-not-allowed',
              className,
            ].join(' ')}
            {...inputProps}
          />
          {suffix && <span className="text-ak-muted shrink-0 inline-flex items-center">{suffix}</span>}
        </div>
      )}

      {error ? (
        <p id={msgId} role="alert" className="ak-tiny font-medium text-[var(--ak-danger-pill-ink)]">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="ak-tiny text-ak-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
