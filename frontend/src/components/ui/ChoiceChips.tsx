import type { ReactNode } from 'react';

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

interface SingleChoiceProps<T extends string | number> {
  multiple?: false;
  value: T | null | undefined;
  onChange: (value: T) => void;
}

interface MultiChoiceProps<T extends string | number> {
  multiple: true;
  value: T[];
  onChange: (value: T[]) => void;
}

export type ChoiceChipsProps<T extends string | number> = {
  options: ChoiceOption<T>[];
  label?: string;
  disabled?: boolean;
  className?: string;
} & (SingleChoiceProps<T> | MultiChoiceProps<T>);

export function ChoiceChips<T extends string | number>(props: ChoiceChipsProps<T>) {
  const { options, label, disabled = false, className = '' } = props;

  const isSelected = (optVal: T) =>
    props.multiple ? props.value.includes(optVal) : props.value === optVal;

  const handleSelect = (optVal: T) => {
    if (props.multiple) {
      const exists = props.value.includes(optVal);
      props.onChange(exists ? props.value.filter((v) => v !== optVal) : [...props.value, optVal]);
    } else {
      props.onChange(optVal);
    }
  };

  return (
    <div
      role={props.multiple ? 'group' : 'radiogroup'}
      aria-label={label}
      className={['flex flex-wrap gap-2', className].join(' ')}
    >
      {options.map((opt) => {
        const selected = isSelected(opt.value);
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={String(opt.value)}
            type="button"
            disabled={isDisabled}
            role={props.multiple ? undefined : 'radio'}
            aria-checked={props.multiple ? undefined : selected}
            aria-pressed={props.multiple ? selected : undefined}
            onClick={() => handleSelect(opt.value)}
            className={[
              'min-h-[44px] px-4 py-2 rounded-xl border ak-small font-semibold transition-colors cursor-pointer select-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red focus-visible:ring-offset-2 focus-visible:ring-offset-ak-chalk',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              selected
                ? 'bg-ak-red-solid text-white border-ak-red-solid'
                : 'bg-ak-surface text-ak-ink-2 border-ak-line hover:bg-ak-sunken hover:text-ak-ink',
            ].join(' ')}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
