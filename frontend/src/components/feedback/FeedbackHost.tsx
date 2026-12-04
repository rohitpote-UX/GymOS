import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  confirmSheet as rawConfirm,
  dismissToast,
  resolveConfirmSheet,
  subscribeFeedback,
  ToastItem,
  ConfirmOptions,
} from './feedbackStore';

export { toast, confirmSheet } from './feedbackStore';
export type { ToastItem, ConfirmOptions };
export { rawConfirm };

export const FeedbackHost: React.FC = () => {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirm, setConfirm] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pushedHistoryRef = useRef(false);

  useEffect(() => {
    return subscribeFeedback((state) => {
      setToasts(state.toasts);
      setConfirm(state.confirm);
    });
  }, []);

  useEffect(() => {
    if (!confirm) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    // Push a sentinel state so Android back button closes the confirmation sheet
    let poppedByBack = false;
    try {
      window.history.pushState({ __feedbackConfirm: true }, '');
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }

    const focusTimer = window.setTimeout(() => {
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables && focusables.length > 0) {
        focusables[0].focus();
      }
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        resolveConfirmSheet(false);
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const handlePopState = () => {
      poppedByBack = true;
      pushedHistoryRef.current = false;
      resolveConfirmSheet(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);

      if (!poppedByBack && pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
      previousFocusRef.current?.focus?.();
    };
  }, [confirm]);

  return (
    <>
      {/* Toast stack above mobile bottom bar */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2 sm:w-96 pointer-events-none">
          {toasts.map((item) => {
            const isError = item.type === 'error';
            const borderAccent =
              item.type === 'error'
                ? 'border-[var(--semantic-danger)]'
                : item.type === 'success'
                ? 'border-[var(--semantic-success)]'
                : 'border-[var(--semantic-info)]';
            const iconColor =
              item.type === 'error'
                ? 'text-[var(--semantic-danger)]'
                : item.type === 'success'
                ? 'text-[var(--semantic-success)]'
                : 'text-[var(--semantic-info)]';

            return (
              <div
                key={item.id}
                role={isError ? 'alert' : 'status'}
                aria-live={isError ? 'assertive' : 'polite'}
                onClick={isError ? () => dismissToast(item.id) : undefined}
                className={`pointer-events-auto bg-[var(--bg-card)] text-[var(--text-primary)] border-2 ${borderAccent} rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 ${
                  isError ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.type === 'error' ? (
                    <AlertCircle className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
                  ) : item.type === 'success' ? (
                    <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
                  ) : (
                    <Info className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
                  )}
                  <span className="text-base leading-snug break-words">{item.text}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.type === 'undo' && item.onUndo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const fn = item.onUndo;
                        dismissToast(item.id);
                        void fn?.();
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-red)] text-white text-sm font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t('feedback.undo', 'Undo')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      dismissToast(item.id);
                    }}
                    aria-label={t('common.close', 'Close')}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation bottom sheet (mobile) / centered dialog (desktop) */}
      {confirm && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => resolveConfirmSheet(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-confirm-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-main)] rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h2 id="feedback-confirm-title" className="text-lg font-bold text-[var(--text-primary)]">
                {confirm.title}
              </h2>
              {confirm.message && (
                <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                  {confirm.message}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => resolveConfirmSheet(false)}
                className="min-h-[52px] flex-1 px-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card-hover)] text-[var(--text-primary)] text-base font-semibold cursor-pointer"
              >
                {confirm.cancelText || t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirmSheet(true)}
                className={`min-h-[52px] flex-1 px-4 rounded-xl text-white text-base font-bold cursor-pointer ${
                  confirm.danger
                    ? 'bg-[var(--semantic-danger)] hover:bg-[var(--brand-red-hover)]'
                    : 'bg-[var(--semantic-success)] hover:opacity-90'
                }`}
              >
                {confirm.confirmText || t('common.confirm', 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default FeedbackHost;
