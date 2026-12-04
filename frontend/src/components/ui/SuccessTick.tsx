import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { money } from '../../lib/formatters';

export interface SuccessTickProps {
  title?: string;
  subtitle?: string;
  amount?: number;
  onDone?: () => void;
  delayMs?: number;
  className?: string;
}

export function SuccessTick({
  title,
  subtitle,
  amount,
  onDone,
  delayMs = 1400,
  className = '',
}: SuccessTickProps) {
  const { i18n } = useTranslation();
  const [shownAmount, setShownAmount] = useState(amount !== undefined ? 0 : null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    try { navigator.vibrate?.(30); } catch { /* unsupported */ }
    if (!doneRef.current) return;
    const id = window.setTimeout(() => doneRef.current?.(), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);

  useEffect(() => {
    if (amount === undefined) return setShownAmount(null);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || amount === 0) return setShownAmount(amount);

    const start = performance.now();
    const duration = 600;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShownAmount(Math.round(amount * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [amount]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={['flex flex-col items-center text-center py-4 gap-3', className].join(' ')}
    >
      <div className="w-16 h-16 rounded-full bg-ak-green-tint flex items-center justify-center">
        <svg viewBox="0 0 52 52" className="w-11 h-11 text-ak-green" fill="none" aria-hidden="true">
          <circle cx="26" cy="26" r="22" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.25" />
          <path
            d="M16 27l7.5 7.5L38 19"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={58}
            className="ak-tick-stroke"
          />
        </svg>
      </div>
      {shownAmount !== null && (
        <div className="ak-display text-ak-ink tabular-nums">
          {money(shownAmount, i18n.language)}
        </div>
      )}
      {title && <h3 className="ak-title text-ak-ink">{title}</h3>}
      {subtitle && <p className="ak-small text-ak-muted max-w-xs">{subtitle}</p>}
    </div>
  );
}
