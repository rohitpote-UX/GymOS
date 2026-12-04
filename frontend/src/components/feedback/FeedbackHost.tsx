import React, { useEffect, useState } from 'react';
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
import { Button, IconButton, Sheet } from '../ui';

export { toast, confirmSheet } from './feedbackStore';
export type { ToastItem, ConfirmOptions };
export { rawConfirm };

export const FeedbackHost: React.FC = () => {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirm, setConfirm] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  useEffect(() => {
    return subscribeFeedback((state) => {
      setToasts(state.toasts);
      setConfirm(state.confirm);
    });
  }, []);

  return (
    <>
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2 sm:w-96 pointer-events-none">
          {toasts.map((item) => {
            const isError = item.type === 'error';
            const borderAccent =
              item.type === 'error'
                ? 'border-l-4 border-l-ak-danger'
                : item.type === 'success'
                ? 'border-l-4 border-l-ak-green'
                : 'border-l-4 border-l-ak-info';
            const iconColor =
              item.type === 'error'
                ? 'text-ak-danger'
                : item.type === 'success'
                ? 'text-ak-green'
                : 'text-ak-info';

            return (
              <div
                key={item.id}
                role={isError ? 'alert' : 'status'}
                aria-live={isError ? 'assertive' : 'polite'}
                onClick={isError ? () => dismissToast(item.id) : undefined}
                className={`pointer-events-auto bg-ak-surface text-ak-ink border border-ak-line ${borderAccent} rounded-2xl px-4 py-3 shadow-[var(--ak-shadow-float)] flex items-center justify-between gap-3 ${
                  isError ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.type === 'error' ? (
                    <AlertCircle className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
                  ) : item.type === 'success' ? (
                    <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
                  ) : (
                    <Info className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
                  )}
                  <span className="ak-body leading-snug break-words">{item.text}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.type === 'undo' && item.onUndo && (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<RotateCcw className="w-4 h-4" />}
                      onClick={(e) => {
                        e.stopPropagation();
                        const fn = item.onUndo;
                        dismissToast(item.id);
                        void fn?.();
                      }}
                    >
                      {t('feedback.undo', 'Undo')}
                    </Button>
                  )}
                  <IconButton
                    label={t('common.close', 'Close')}
                    icon={<X className="w-4 h-4" />}
                    onClick={(e) => {
                      e.stopPropagation();
                      dismissToast(item.id);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Sheet
        open={Boolean(confirm)}
        onClose={() => resolveConfirmSheet(false)}
        title={confirm?.title}
        className="sm:max-w-md"
        footer={
          confirm ? (
            <div className="w-full flex flex-col-reverse sm:flex-row gap-2.5">
              <Button
                variant="secondary"
                size="lg"
                fullWidth
                onClick={() => resolveConfirmSheet(false)}
              >
                {confirm.cancelText || t('common.cancel', 'Cancel')}
              </Button>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => resolveConfirmSheet(true)}
              >
                {confirm.confirmText || t('common.confirm', 'Confirm')}
              </Button>
            </div>
          ) : undefined
        }
      >
        {confirm?.message ? (
          <p className="ak-body text-ak-ink-2 leading-relaxed">{confirm.message}</p>
        ) : (
          <span className="sr-only">{confirm?.title}</span>
        )}
      </Sheet>
    </>
  );
};

export default FeedbackHost;
