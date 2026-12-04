import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from 'react-i18next';

interface ThemeSwitcherProps {
  variant?: 'icon' | 'labeled' | 'pill';
  className?: string;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ variant = 'icon', className = '' }) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { i18n } = useTranslation();

  const labelText = isDark
    ? i18n.language === 'mr' ? 'लाइट मोड' : i18n.language === 'hi' ? 'लाइट मोड' : 'Light Mode'
    : i18n.language === 'mr' ? 'डार्क मोड' : i18n.language === 'hi' ? 'डार्क मोड' : 'Dark Mode';

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer select-none ${
          isDark
            ? 'bg-ak-surface border-ak-line text-ak-muted hover:text-white hover:border-ak-red/40'
            : 'bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:border-ak-red/40'
        } ${className}`}
        title={labelText}
        aria-label={labelText}
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-semibold">{labelText}</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-slate-700" />
            <span className="text-xs font-semibold">{labelText}</span>
          </>
        )}
      </button>
    );
  }

  if (variant === 'labeled') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer ${
          isDark
            ? 'bg-ak-surface border-ak-line text-ak-muted hover:text-white'
            : 'bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900'
        } ${className}`}
        title={labelText}
        aria-label={labelText}
      >
        <span className="text-xs font-medium">{labelText}</span>
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-slate-700" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
        isDark
          ? 'bg-ak-surface border-ak-line text-ak-muted hover:text-white hover:border-ak-red/50'
          : 'bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:border-ak-red/50'
      } ${className}`}
      title={labelText}
      aria-label={labelText}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 hover:rotate-45 transition-transform" />
      ) : (
        <Moon className="w-4 h-4 text-slate-800 -rotate-12 hover:rotate-0 transition-transform" />
      )}
    </button>
  );
};
