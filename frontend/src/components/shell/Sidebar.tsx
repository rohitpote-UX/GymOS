import { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, Building2, ChevronDown, LogOut, Moon, Search, Sun, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useUiMode } from '../../context/UiModeContext';
import { setAppLanguage } from '../../i18n';
import { openOutboxPanel } from '../../lib/outbox';
import {
  getFilteredNavigation,
  moreItemsFor,
  type NavGroupKey,
} from '../../config/navigationConfig';
import { IconButton } from '../ui';
import { HelpButton } from '../../features/help/HelpButton';

const GROUP_ORDER: Array<{ key: NavGroupKey; labelKey: string }> = [
  { key: 'gym', labelKey: 'shell.group_gym' },
  { key: 'money', labelKey: 'shell.group_money' },
  { key: 'shop', labelKey: 'shell.group_shop' },
  { key: 'grow', labelKey: 'shell.group_grow' },
  { key: 'me', labelKey: 'shell.group_me' },
];

export function Sidebar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { t, i18n } = useTranslation();
  const { user, activeBranchId, setActiveBranchId, isOnline, outboxCount, isSyncing, logout, setLanguage } = useAuth();
  // Signed in: save to the account too, so a reload keeps the choice.
  const pickLanguage = (lang: string) =>
    user ? setLanguage(lang === 'hi' || lang === 'mr' ? lang : 'en') : setAppLanguage(lang);
  const { theme, toggleTheme } = useTheme();
  const { simpleMode, setSimpleMode } = useUiMode();
  const [allExpanded, setAllExpanded] = useState(false);

  const grouped = useMemo(() => moreItemsFor(user, simpleMode), [user, simpleMode]);
  const legacyDestinations = useMemo(() => getFilteredNavigation(user), [user]);
  const branches = user?.branches ?? [];

  return (
    <aside
      className={`ak-iron w-64 bg-ak-surface border-r border-ak-line flex-col justify-between hidden md:flex shrink-0 ${
        user?.impersonating ? 'pt-10' : ''
      }`}
    >
      <div className="flex-1 flex flex-col min-h-0">
        <div className="p-4 border-b border-ak-line flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-ak-red-solid text-white flex items-center justify-center font-bold ak-section shrink-0">
            {user?.gym?.name ? user.gym.name.substring(0, 2).toUpperCase() : 'OS'}
          </div>
          <div className="min-w-0">
            <h1 className="ak-small font-bold text-ak-ink truncate">
              {user?.gym?.name || 'Gym Business OS'}
            </h1>
            <p className="ak-tiny text-ak-muted truncate">
              {user?.gym?.branding?.tagline || 'Gym Business OS'}
            </p>
          </div>
        </div>

        <div className="p-3 border-b border-ak-line space-y-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full min-h-[44px] bg-ak-sunken hover:bg-ak-line/60 border border-ak-line rounded-xl px-3 ak-small text-ak-muted hover:text-ak-ink flex items-center justify-between gap-2 cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('common.search')}</span>
            </span>
            <kbd className="ak-tiny px-1.5 py-0.5 rounded bg-ak-surface border border-ak-line">⌘K</kbd>
          </button>

          {branches.length > 1 && (
            <div className="flex items-center gap-2 px-2.5 min-h-[44px] rounded-xl bg-ak-sunken border border-ak-line">
              <Building2 className="w-4 h-4 text-ak-muted shrink-0" aria-hidden="true" />
              <select
                aria-label={t('shell.select_branch')}
                value={activeBranchId || ''}
                onChange={(e) => setActiveBranchId(parseInt(e.target.value, 10))}
                className="w-full bg-transparent ak-tiny font-semibold text-ak-ink focus:outline-none cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-4">
          {GROUP_ORDER.map((group) => {
            const items = grouped[group.key];
            if (!items || items.length === 0) return null;
            return (
              <div key={group.key} className="space-y-1">
                <div className="ak-tiny font-bold text-ak-muted px-3">{t(group.labelKey)}</div>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        [
                          'min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl ak-small font-semibold transition-colors',
                          isActive ? 'bg-white/[0.08] text-ak-ink shadow-[inset_3px_0_0_var(--ak-red)]' : 'text-ak-muted hover:bg-white/[0.05] hover:text-ak-ink',
                        ].join(' ')
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t(item.labelKey, item.defaultLabel)}</span>
                    </NavLink>
                  );
                })}
              </div>
            );
          })}

          {user?.role !== 'member' && (
            <div className="pt-2 border-t border-ak-line">
              <button
                type="button"
                onClick={() => setAllExpanded((v) => !v)}
                className="w-full min-h-[44px] px-3 flex items-center justify-between ak-tiny font-bold text-ak-muted hover:text-ak-ink cursor-pointer"
              >
                <span>{t('shell.all_pages')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${allExpanded ? 'rotate-180' : ''}`} />
              </button>
              {allExpanded && (
                <div className="space-y-2 pt-1">
                  {legacyDestinations.map((dest) => {
                    const subList = dest.subItems && dest.subItems.length > 0
                      ? dest.subItems
                      : [{ id: dest.id, labelKey: dest.labelKey, defaultLabel: dest.defaultLabel, to: dest.to, icon: dest.icon }];
                    return subList.map((sub) => {
                      const SubIcon = sub.icon;
                      return (
                        <NavLink
                          key={sub.id}
                          to={sub.to}
                          end={sub.to === '/'}
                          className={({ isActive }) =>
                            [
                              'min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-lg ak-tiny font-medium transition-colors',
                              isActive ? 'bg-ak-red-tint text-[var(--ak-red-pill-ink)] font-semibold' : 'text-ak-muted hover:bg-ak-sunken hover:text-ak-ink',
                            ].join(' ')
                          }
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{t(sub.labelKey, sub.defaultLabel)}</span>
                        </NavLink>
                      );
                    });
                  })}
                </div>
              )}
            </div>
          )}
        </nav>
      </div>

      <div className="p-3 border-t border-ak-line space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 ak-tiny text-ak-muted">
            {isOnline ? <Wifi className="w-3.5 h-3.5 text-ak-green" /> : <WifiOff className="w-3.5 h-3.5 text-ak-amber" />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </span>
          {outboxCount > 0 && (
            <button
              type="button"
              onClick={openOutboxPanel}
              className="min-h-[32px] px-2.5 rounded-full bg-ak-red-tint text-[var(--ak-red-pill-ink)] ak-tiny font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowRightLeft className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{outboxCount}</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <select
            aria-label={t('ui.language', 'Language')}
            value={i18n.language || 'en'}
            onChange={(e) => { void pickLanguage(e.target.value); }}
            className="min-h-[36px] px-2 rounded-lg bg-ak-sunken border border-ak-line ak-tiny font-semibold text-ak-ink focus:outline-none cursor-pointer"
          >
            <option value="en">EN</option>
            <option value="hi">HI</option>
            <option value="mr">MR</option>
          </select>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSimpleMode(!simpleMode)}
              title={t('shell.simple_view_desc')}
              className={`min-h-[44px] px-2 rounded-lg border ak-tiny font-semibold cursor-pointer ${
                simpleMode ? 'bg-ak-red-tint text-[var(--ak-red-pill-ink)] border-ak-line' : 'bg-ak-sunken text-ak-muted border-ak-line'
              }`}
            >
              {simpleMode ? t('shell.mode_simple', 'Simple') : t('shell.mode_full', 'Full')}
            </button>
            <HelpButton small />
            <IconButton
              label={t('ui.theme', 'Theme')}
              icon={theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              onClick={toggleTheme}
            />
            <IconButton
              label={t('common.logout', 'Logout')}
              variant="danger"
              icon={<LogOut className="w-4 h-4" />}
              onClick={() => void logout()}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
