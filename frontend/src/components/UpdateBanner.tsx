/// <reference types="vite-plugin-pwa/react" />
import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';

export const UpdateBanner: React.FC = () => {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm bg-ak-surface text-ak-ink border border-ak-line rounded-2xl px-4 py-2.5 shadow-[var(--ak-shadow-float)] flex items-center justify-between gap-3"
    >
      <span className="ak-small font-semibold">{t('pwa.update_ready', 'New version ready')}</span>
      <Button
        variant="primary"
        size="sm"
        icon={<RefreshCw className="w-3.5 h-3.5" />}
        onClick={() => updateServiceWorker(true)}
      >
        {t('pwa.update_now', 'Update now')}
      </Button>
    </div>
  );
};

export default UpdateBanner;
