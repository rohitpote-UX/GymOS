import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  closeOnBackdrop?: boolean;
  className?: string;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  closeOnBackdrop = true,
  className = '',
}: SheetProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // StrictMode (dev) runs the effect, cleans up and runs it again at once. The cleanup's
  // history.back() is deferred so that re-run can cancel it and keep the same entry;
  // otherwise its popstate arrives after the re-run and closes the sheet straight away.
  const pendingBack = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let closedByPop = false;
    let pushed = false;
    if (pendingBack.current !== null) {
      window.clearTimeout(pendingBack.current);
      pendingBack.current = null;
      pushed = true;
    } else {
      try { window.history.pushState({ akSheet: true }, ''); pushed = true; } catch { /* noop */ }
    }
    const isTop = () => {
      const all = document.querySelectorAll('[data-ak-sheet]');
      return all.length === 0 || all[all.length - 1] === panelRef.current;
    };
    const onPop = () => { if (isTop()) { closedByPop = true; closeRef.current(); } };
    const onKey = (e: KeyboardEvent) => {
      if (!isTop()) return;
      if (e.key === 'Escape') { e.stopPropagation(); return closeRef.current(); }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };

    window.addEventListener('popstate', onPop);
    document.addEventListener('keydown', onKey);
    const raf = requestAnimationFrame(() => panelRef.current?.focus());

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (pushed && !closedByPop) {
        pendingBack.current = window.setTimeout(() => {
          pendingBack.current = null;
          if (window.history.state?.akSheet) window.history.back();
        }, 0);
      }
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center sm:p-4">
      <div
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
      />
      <div
        ref={panelRef}
        data-ak-sheet="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={[
          'relative w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-ak-surface text-ak-ink border border-ak-line',
          'rounded-t-2xl sm:rounded-2xl shadow-[var(--ak-shadow-float)] overflow-hidden focus:outline-none',
          className,
        ].join(' ')}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-ak-line" aria-hidden="true" />
        </div>
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-4 pb-3 border-b border-ak-line shrink-0">
            <div className="min-w-0">
              {title && <h2 id={titleId} className="ak-section text-ak-ink">{title}</h2>}
              {subtitle && <p className="ak-tiny text-ak-muted mt-0.5">{subtitle}</p>}
            </div>
            <IconButton label={t('common.close')} icon={<X className="w-5 h-5" />} onClick={onClose} className="-mr-2 -mt-1" />
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-ak-line bg-ak-surface shrink-0 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
