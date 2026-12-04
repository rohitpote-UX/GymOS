import React, { useEffect, useState } from 'react';
import { RefreshCw, Trash2, X, AlertTriangle, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  closeOutboxPanel,
  discardOutboxItem,
  OutboxItem,
  retryOutboxItem,
  subscribeOutbox,
  subscribeOutboxPanel,
} from '../../lib/outbox';
import { confirmSheet, toast } from './feedbackStore';
import { useAuth } from '../../context/AuthContext';

export const OutboxPanel: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, isOnline } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const unsubOpen = subscribeOutboxPanel(setOpen);
    const unsubItems = subscribeOutbox((list, s) => {
      setItems(list);
      setSyncing(s);
    });
    return () => {
      unsubOpen();
      unsubItems();
    };
  }, []);

  if (!open || !user) return null;

  const handleRetry = async (item: OutboxItem) => {
    if (!isOnline) {
      toast.error(t('common.no_internet', 'No internet. Please try again.'));
      return;
    }
    const count = await retryOutboxItem(item.id);
    if (count > 0) {
      toast.success(`${item.label}`);
    }
  };

  const handleRemove = async (item: OutboxItem) => {
    const confirmed = await confirmSheet({
      title: t('outbox.remove_confirm_title', 'Remove queued action?'),
      message: t('outbox.remove_confirm_msg', 'This action was saved offline and will not be sent to the server.'),
      confirmText: t('outbox.remove', 'Remove'),
      cancelText: t('common.cancel', 'Cancel'),
      danger: true,
    });
    if (confirmed) {
      discardOutboxItem(item.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[55] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={closeOutboxPanel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('outbox.waiting_title', 'Waiting to send ({{count}})', { count: items.length })}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[82vh] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-main)] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--border-main)] flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {t('outbox.waiting_title', 'Waiting to send ({{count}})', { count: items.length })}
          </h2>
          <button
            type="button"
            onClick={closeOutboxPanel}
            aria-label={t('common.close', 'Close')}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {items.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] text-center py-6">
              {t('outbox.empty', 'All saved actions have been sent.')}
            </p>
          ) : (
            items.map((item) => {
              const errMsg = item.lastError || item.error;
              const isFailed = Boolean(item.failed || errMsg);
              const timeStr = new Date(item.createdAt).toLocaleTimeString(i18n.language || 'en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={item.id}
                  className="bg-[var(--bg-main)] border border-[var(--border-main)] rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] break-words">
                        {item.label}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{timeStr}</span>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                        isFailed
                          ? 'bg-[var(--brand-red-subtle)] text-[var(--semantic-danger)]'
                          : 'bg-amber-500/15 text-[var(--semantic-warning)]'
                      }`}
                    >
                      {isFailed
                        ? t('outbox.status_failed', 'Failed')
                        : t('outbox.status_pending', 'Waiting for internet')}
                    </span>
                  </div>

                  {errMsg && (
                    <div className="text-xs text-[var(--semantic-danger)] flex items-start gap-1.5 bg-[var(--brand-red-subtle)] px-3 py-2 rounded-xl">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleRetry(item)}
                      disabled={syncing || !isOnline}
                      className="min-h-[44px] px-4 rounded-xl bg-[var(--semantic-success)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>{t('common.retry', 'Retry')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemove(item)}
                      className="min-h-[44px] px-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--semantic-danger)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('outbox.remove', 'Remove')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default OutboxPanel;
