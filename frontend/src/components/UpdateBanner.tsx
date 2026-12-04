/// <reference types="vite-plugin-pwa/react" />
import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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
      className="fixed bottom-20 md:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm bg-slate-900 dark:bg-white text-white dark:text-slate-900 border border-slate-700 dark:border-slate-200 rounded-2xl px-4 py-2.5 shadow-xl flex items-center justify-between gap-3"
    >
      <span className="text-sm font-medium">{t('pwa.update_ready', 'New version ready')}</span>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C2B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{t('pwa.update_now', 'Update now')}</span>
      </button>
    </div>
  );
};

export default UpdateBanner;
