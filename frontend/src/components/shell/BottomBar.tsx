import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useUiMode } from '../../context/UiModeContext';
import { bottomBarFor } from '../../config/navigationConfig';

export interface BottomBarProps {
  onOpenPlus: () => void;
}

export function BottomBar({ onOpenPlus }: BottomBarProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { simpleMode } = useUiMode();

  const items = bottomBarFor(user, simpleMode);
  if (items.length === 0) return null;

  return (
    <nav
      aria-label={t('ui.primary_navigation', 'Primary navigation')}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-ak-surface border-t border-ak-line px-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          if (item.isPlus) {
            return (
              <div key={item.id} className="flex items-center justify-center flex-1">
                <button
                  type="button"
                  onClick={onOpenPlus}
                  aria-label={t(item.labelKey, item.defaultLabel)}
                  className="w-14 h-14 -mt-5 rounded-full bg-ak-red-solid hover:bg-ak-red-hover text-white border-4 border-ak-chalk shadow-[var(--ak-shadow-float)] inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
                >
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </button>
              </div>
            );
          }

          return (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                [
                  'flex-1 min-w-0 min-h-[56px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors',
                  isActive ? 'text-ak-red font-bold' : 'text-ak-muted hover:text-ak-ink',
                ].join(' ')
              }
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="ak-tiny leading-none truncate max-w-full">
                {t(item.labelKey, item.defaultLabel)}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
