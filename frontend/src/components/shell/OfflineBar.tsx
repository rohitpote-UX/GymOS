import { WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { openOutboxPanel } from '../../lib/outbox';

export function OfflineBar() {
  const { t } = useTranslation();
  const { isOnline, outboxCount } = useAuth();

  if (isOnline && outboxCount === 0) return null;

  const text = !isOnline
    ? t('shell.offline_bar', { count: outboxCount })
    : t('outbox.waiting_title', 'Waiting to send ({{count}})', { count: outboxCount });

  return (
    <button
      type="button"
      onClick={openOutboxPanel}
      className="w-full min-h-[44px] px-4 py-2 bg-ak-amber-tint text-[var(--ak-amber-pill-ink)] border-b border-ak-line flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-95 transition-opacity"
    >
      <span className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="ak-small font-semibold truncate">{text}</span>
      </span>
      <span className="ak-tiny font-bold underline underline-offset-2 shrink-0">
        {t('shell.open_outbox')}
      </span>
    </button>
  );
}
