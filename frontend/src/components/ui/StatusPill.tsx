import { useTranslation } from 'react-i18next';

export type StatusKind = 'active' | 'ending' | 'expired' | 'frozen' | 'due' | 'paid' | 'new';

export interface StatusPillProps {
  status: StatusKind;
  label?: string;
  dot?: boolean;
  className?: string;
}

const STYLE_MAP: Record<StatusKind, { bg: string; ink: string; dot: string }> = {
  active: { bg: 'bg-ak-green-tint', ink: 'text-[var(--ak-green-pill-ink)]', dot: 'bg-ak-green' },
  paid: { bg: 'bg-ak-green-tint', ink: 'text-[var(--ak-green-pill-ink)]', dot: 'bg-ak-green' },
  ending: { bg: 'bg-ak-amber-tint', ink: 'text-[var(--ak-amber-pill-ink)]', dot: 'bg-ak-amber' },
  due: { bg: 'bg-ak-amber-tint', ink: 'text-[var(--ak-amber-pill-ink)]', dot: 'bg-ak-amber' },
  expired: { bg: 'bg-ak-danger-tint', ink: 'text-[var(--ak-danger-pill-ink)]', dot: 'bg-ak-danger' },
  frozen: { bg: 'bg-ak-sunken', ink: 'text-ak-ink-2', dot: 'bg-ak-muted' },
  new: { bg: 'bg-ak-info-tint', ink: 'text-[var(--ak-info-pill-ink)]', dot: 'bg-ak-info' },
};

export function StatusPill({ status, label, dot = false, className = '' }: StatusPillProps) {
  const { t } = useTranslation();
  const s = STYLE_MAP[status];
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ak-tiny font-semibold leading-none whitespace-nowrap',
        s.bg,
        s.ink,
        className,
      ].join(' ')}
    >
      {dot && <span className={['w-1.5 h-1.5 rounded-full shrink-0', s.dot].join(' ')} aria-hidden="true" />}
      {label ?? t(`status.${status}`)}
    </span>
  );
}
