import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber, money } from '../../lib/formatters';

export interface MoneyFieldProps {
  label: string;
  value: number | '';
  onChange: (value: number | '') => void;
  fullAmount?: number;
  presets?: number[];
  max?: number;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function MoneyField({
  label,
  value,
  onChange,
  fullAmount,
  presets = [500, 1000],
  max,
  hint,
  error,
  required,
  disabled,
  placeholder = '0',
  className = '',
}: MoneyFieldProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const msgId = `${id}-msg`;

  const applyDelta = (delta: number) => {
    const base = typeof value === 'number' && !isNaN(value) ? value : 0;
    const next = base + delta;
    onChange(max !== undefined ? Math.min(next, max) : next);
  };

  return (
    <div className={['flex flex-col gap-2', className].join(' ')}>
      <label htmlFor={id} className="ak-small font-semibold text-ak-ink-2">
        {label}
        {required && <span className="text-ak-red ml-0.5" aria-hidden="true">*</span>}
      </label>

      <div
        className={[
          'flex items-center gap-2 min-h-[54px] px-4 rounded-xl bg-ak-surface border transition-colors',
          error ? 'border-ak-danger focus-within:ring-2 focus-within:ring-ak-danger/30' : 'border-ak-line focus-within:border-ak-red focus-within:ring-2 focus-within:ring-ak-red/20',
        ].join(' ')}
      >
        <span className="ak-title text-ak-muted select-none shrink-0" aria-hidden="true">₹</span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={max}
          step="any"
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error || hint ? msgId : undefined}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') return onChange('');
            const parsed = Number(raw);
            if (!isNaN(parsed) && parsed >= 0) onChange(parsed);
          }}
          className="w-full min-w-0 bg-transparent text-ak-ink ak-title tabular-nums placeholder:text-ak-muted focus:outline-none py-2"
        />
      </div>

      {(presets.length > 0 || (fullAmount !== undefined && fullAmount > 0)) && !disabled && (
        <div className="flex flex-wrap gap-2">
          {presets.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => applyDelta(amt)}
              className="min-h-[44px] px-3.5 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink-2 ak-small font-semibold tabular-nums hover:text-ak-ink cursor-pointer transition-colors"
            >
              +₹{formatNumber(amt)}
            </button>
          ))}
          {fullAmount !== undefined && fullAmount > 0 && (
            <button
              type="button"
              onClick={() => onChange(fullAmount)}
              className="min-h-[44px] px-3.5 rounded-xl bg-ak-green-tint border border-ak-line text-[var(--ak-green-pill-ink)] ak-small font-semibold tabular-nums hover:opacity-90 cursor-pointer transition-opacity"
            >
              {t('ui.full')} ({money(fullAmount, i18n.language)})
            </button>
          )}
        </div>
      )}

      {error ? (
        <p id={msgId} role="alert" className="ak-tiny font-medium text-[var(--ak-danger-pill-ink)]">{error}</p>
      ) : hint ? (
        <p id={msgId} className="ak-tiny text-ak-muted">{hint}</p>
      ) : null}
    </div>
  );
}
