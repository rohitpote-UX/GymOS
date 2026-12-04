import React, { useEffect, useState } from 'react';
import { RefreshCw, Trash2, AlertTriangle, Clock } from 'lucide-react';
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
import { Button, Card, EmptyState, Sheet, StatusPill } from '../ui';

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
    <Sheet
      open={Boolean(open && user)}
      onClose={closeOutboxPanel}
      title={t('outbox.waiting_title', 'Waiting to send ({{count}})', { count: items.length })}
    >
      {items.length === 0 ? (
        <EmptyState
          title={t('outbox.empty', 'All saved actions have been sent.')}
          className="border-0 bg-transparent py-6"
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const errMsg = item.lastError || item.error;
            const isFailed = Boolean(item.failed || errMsg);
            const timeStr = new Date(item.createdAt).toLocaleTimeString(i18n.language || 'en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <Card key={item.id} variant="sunken" padding="sm" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="ak-small font-semibold text-ak-ink break-words">
                      {item.label}
                    </p>
                    <p className="ak-tiny text-ak-muted flex items-center gap-1 mt-0.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{timeStr}</span>
                    </p>
                  </div>
                  <StatusPill
                    status={isFailed ? 'expired' : 'due'}
                    label={isFailed ? t('outbox.status_failed', 'Failed') : t('outbox.status_pending', 'Waiting for internet')}
                    dot
                  />
                </div>

                {errMsg && (
                  <div className="ak-tiny text-[var(--ak-danger-pill-ink)] flex items-start gap-1.5 bg-ak-danger-tint px-3 py-2 rounded-xl">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleRetry(item)}
                    disabled={syncing || !isOnline}
                    icon={<RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />}
                  >
                    {t('common.retry', 'Retry')}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void handleRemove(item)}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    {t('outbox.remove', 'Remove')}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Sheet>
  );
};

export default OutboxPanel;
