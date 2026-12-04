import { useTranslation } from 'react-i18next';
import { Phone, X } from 'lucide-react';
import { normalizePhoneNumber } from '../../../lib/formatters';

interface PhonePickerSheetProps {
  modal: { name: string; numbers: string[] };
  onClose: () => void;
  onSelectNumber: (name: string, num: string) => void;
}

export default function PhonePickerSheet({ modal, onClose, onSelectNumber }: PhonePickerSheetProps) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-60 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              {t('members.select_phone_number', 'Select Phone Number')}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <p className="text-xs text-slate-800 dark:text-slate-200 font-bold">{modal.name || 'Selected Contact'}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('members.select_phone_desc', 'This contact has multiple phone numbers. Choose which one to use:')}
          </p>
        </div>

        <div className="space-y-2">
          {modal.numbers.map((num, idx) => {
            const clean = normalizePhoneNumber(num);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectNumber(modal.name, num)}
                className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-500/20 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 text-left transition flex items-center justify-between group cursor-pointer"
              >
                <div>
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-400 block">
                    {num}
                  </span>
                  {clean !== num && (
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 block">
                      Cleaned: {clean}
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition">
                  Select →
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition"
        >
          {t('common.close', 'Cancel')}
        </button>
      </div>
    </div>
  );
}
