import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GlobalSearchModal } from '../GlobalSearchModal';
import { BottomBar } from './BottomBar';
import { BranchSwitcher } from './BranchSwitcher';
import { OfflineBar } from './OfflineBar';
import { PlusSheet } from './PlusSheet';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell() {
  const { t } = useTranslation();
  const { user, stopImpersonating } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [branchOpen, setBranchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-ak-chalk text-ak-ink flex flex-col md:flex-row">
      {user?.impersonating && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-ak-amber-tint text-[var(--ak-amber-pill-ink)] border-b border-ak-line px-4 py-2 ak-tiny font-bold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 min-w-0 truncate">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('ui.viewing_as', 'Viewing as')} {user.name} ({user.gym?.name})</span>
          </span>
          <button
            type="button"
            onClick={stopImpersonating}
            className="min-h-[32px] px-3 rounded-lg bg-ak-ink text-ak-chalk ak-tiny font-bold cursor-pointer shrink-0"
          >
            {t('ui.exit', 'Exit')}
          </button>
        </div>
      )}

      <Sidebar onOpenSearch={() => setSearchOpen(true)} />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopBar
          onOpenSearch={() => setSearchOpen(true)}
          onOpenBranch={() => setBranchOpen(true)}
        />
        <OfflineBar />
        <main className={`flex-1 min-w-0 pb-24 md:pb-8 ${user?.impersonating ? 'md:pt-10' : ''}`}>
          <Outlet />
        </main>
      </div>

      <BottomBar onOpenPlus={() => setPlusOpen(true)} />
      <PlusSheet open={plusOpen} onClose={() => setPlusOpen(false)} />
      <BranchSwitcher open={branchOpen} onClose={() => setBranchOpen(false)} />
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
