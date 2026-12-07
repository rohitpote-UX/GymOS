import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { setAppLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';

interface LanguageSwitcherProps {
  variant?: 'pill' | 'dropdown' | 'compact';
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'dropdown',
  className = '',
}) => {
  const { t } = useTranslation();
  const { i18n } = useTranslation();
  const { user, setLanguage } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentLangCode = (i18n.language?.slice(0, 2) as SupportedLanguage) || 'en';
  const currentLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentLangCode) || SUPPORTED_LANGUAGES[0];

  const handleSelectLanguage = async (code: SupportedLanguage) => {
    if (code === currentLangCode) {
      setIsOpen(false);
      return;
    }

    try {
      if (user && setLanguage) {
        await setLanguage(code);
      } else {
        await setAppLanguage(code);
      }
    } catch {
      await setAppLanguage(code);
    }

    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (variant === 'pill') {
    return (
      <div
        className={`inline-flex items-center rounded-xl bg-neutral-100 dark:bg-ak-surface p-1 border border-ak-line dark:border-ak-line shadow-inner ${className}`}
        role="group"
        aria-label={t('ui.language_selector', 'Language Selector')}
      >
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isActive = lang.code === currentLangCode;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleSelectLanguage(lang.code as SupportedLanguage)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-ak-red-solid dark:bg-ak-red-solid text-white shadow-sm'
                  : 'text-ak-muted dark:text-ak-muted hover:text-ak-ink dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60'
              }`}
            >
              {lang.nativeName}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-ak-surface hover:bg-slate-200/70 dark:hover:bg-neutral-800/70 border border-slate-200 dark:border-ak-line text-[13px] sm:text-xs font-semibold text-slate-900 dark:text-ak-ink transition-colors cursor-pointer shadow-xs focus:outline-none focus:ring-1 focus:ring-ak-red dark:focus:ring-ak-red min-h-[34px] sm:min-h-[36px]"
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={t('ui.change_language', 'Change Language')}
      >
        <Globe className="w-3.5 h-3.5 text-ak-red dark:text-ak-red shrink-0" />
        <span className="truncate max-w-[54px] sm:max-w-none">{currentLang.nativeName}</span>
        <ChevronDown className="w-3 h-3 text-slate-500 dark:text-ak-muted shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-36 rounded-xl bg-white dark:bg-ak-surface border border-ak-line dark:border-ak-line shadow-[var(--ak-shadow-float)] py-1 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-3 py-1.5 text-[13px] font-bold text-ak-muted dark:text-ak-muted border-b border-ak-line dark:border-ak-line">
            भाषा / Language
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = lang.code === currentLangCode;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectLanguage(lang.code as SupportedLanguage)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-ak-red-solid/10 dark:bg-ak-red-solid/15 text-ak-red dark:text-ak-red font-bold'
                    : 'text-ak-ink dark:text-ak-ink hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                }`}
              >
                <span>{lang.nativeName}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-ak-red dark:text-ak-red ml-2" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
