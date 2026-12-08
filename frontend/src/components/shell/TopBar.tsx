import { useState } from 'react';
import { ChevronDown, LogOut, Moon, Search, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useUiMode } from '../../context/UiModeContext';
import { setAppLanguage } from '../../i18n';
import { openOutboxPanel } from '../../lib/outbox';
import { Button, ChoiceChips, Divider, IconButton, ListRow, Sheet } from '../ui';
import { HelpButton } from '../../features/help/HelpButton';

export interface TopBarProps {
  onOpenSearch: () => void;
  onOpenBranch: () => void;
}

export function TopBar({ onOpenSearch, onOpenBranch }: TopBarProps) {
  const { t, i18n } = useTranslation();
  const { user, activeBranch, outboxCount, logout, setLanguage } = useAuth();
  // Signed in: save to the account too, so a reload keeps the choice.
  const pickLanguage = (lang: string) =>
    user ? setLanguage(lang === 'hi' || lang === 'mr' ? lang : 'en') : setAppLanguage(lang);
  const { theme, toggleTheme } = useTheme();
  const { simpleMode, setSimpleMode } = useUiMode();
  const [accountOpen, setAccountOpen] = useState(false);

  const hasMultiBranch = (user?.branches?.length ?? 0) > 1;
  const initials = (user?.name || user?.gym?.name || 'U').slice(0, 2).toUpperCase();

  return (
    <>
      <header
        className={`md:hidden sticky top-0 z-40 bg-ak-surface border-b border-ak-line px-3 py-2 flex items-center justify-between gap-2 ${
          user?.impersonating ? 'mt-10' : ''
        }`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <div className="min-w-0">
            <h1 className="ak-body font-bold text-ak-ink truncate leading-tight">
              {user?.gym?.name || 'Gym Business OS'}
            </h1>
            {hasMultiBranch && (
              <button
                type="button"
                onClick={onOpenBranch}
                className="min-h-[44px] -my-2 inline-flex items-center gap-1 ak-tiny font-semibold text-ak-red cursor-pointer truncate max-w-full"
              >
                <span className="truncate">{activeBranch?.name || t('shell.all_branches')}</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {user?.role !== 'member' && <HelpButton />}
          {user?.role !== 'member' && (
            <IconButton
              label={t('common.search')}
              variant="ghost"
              icon={<Search className="w-5 h-5" />}
              onClick={onOpenSearch}
            />
          )}
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={t('shell.group_me')}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-ak-sunken border border-ak-line text-ak-ink ak-small font-bold inline-flex items-center justify-center cursor-pointer"
          >
            {initials}
          </button>
        </div>
      </header>

      <Sheet
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        title={user?.name || t('shell.group_me')}
        subtitle={user?.role?.replace('_', ' ')}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="ak-tiny font-semibold text-ak-muted">{t('common.language', 'Language')}</div>
            <ChoiceChips
              label={t('common.language', 'Language')}
              value={(i18n.language || 'en') as 'en' | 'hi' | 'mr'}
              onChange={(lang) => { void pickLanguage(lang); }}
              options={[
                { value: 'en', label: 'English' },
                { value: 'hi', label: 'हिन्दी' },
                { value: 'mr', label: 'मराठी' },
              ]}
            />
          </div>

          <Divider />

          <ListRow
            title={t('common.theme', 'Theme')}
            subtitle={theme === 'dark' ? 'Dark' : 'Light'}
            trailing={theme === 'dark' ? <Moon className="w-4 h-4 text-ak-muted" /> : <Sun className="w-4 h-4 text-ak-muted" />}
            onClick={toggleTheme}
          />

          {user?.role !== 'member' && (
            <ListRow
              title={t('shell.simple_view')}
              subtitle={t('shell.simple_view_desc')}
              trailing={
                <span className="ak-tiny font-bold text-ak-red">
                  {simpleMode ? 'ON' : 'OFF'}
                </span>
              }
              onClick={() => setSimpleMode(!simpleMode)}
            />
          )}

          {outboxCount > 0 && (
            <ListRow
              title={t('outbox.waiting_title', 'Waiting to send ({{count}})', { count: outboxCount })}
              onClick={() => {
                setAccountOpen(false);
                openOutboxPanel();
              }}
              chevron
            />
          )}

          <Divider />

          <Button
            variant="danger"
            fullWidth
            icon={<LogOut className="w-4 h-4" />}
            onClick={() => {
              setAccountOpen(false);
              void logout();
            }}
          >
            {t('common.logout', 'Logout')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
