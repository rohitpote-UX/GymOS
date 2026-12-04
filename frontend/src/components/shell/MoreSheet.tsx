import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useUiMode } from '../../context/UiModeContext';
import {
  allSearchablePagesFor,
  moreItemsFor,
  type NavGroupKey,
  type NavItem,
} from '../../config/navigationConfig';
import { Card, EmptyState, PageHeader, SearchBox, Sheet } from '../ui';

const GROUP_ORDER: Array<{ key: NavGroupKey; labelKey: string }> = [
  { key: 'gym', labelKey: 'shell.group_gym' },
  { key: 'money', labelKey: 'shell.group_money' },
  { key: 'shop', labelKey: 'shell.group_shop' },
  { key: 'grow', labelKey: 'shell.group_grow' },
  { key: 'me', labelKey: 'shell.group_me' },
];

export function MoreView({ onSelect }: { onSelect?: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { simpleMode, setSimpleMode } = useUiMode();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => moreItemsFor(user, simpleMode), [user, simpleMode]);
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return allSearchablePagesFor(user).filter((item) =>
      t(item.labelKey, item.defaultLabel).toLowerCase().includes(q) ||
      item.defaultLabel.toLowerCase().includes(q),
    );
  }, [query, user, t]);

  const go = (item: NavItem) => {
    onSelect?.();
    navigate(item.to);
  };

  const renderTile = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => go(item)}
        className="min-h-[80px] p-3 rounded-2xl bg-ak-surface hover:bg-ak-sunken border border-ak-line flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
      >
        <div className="w-9 h-9 rounded-xl bg-ak-sunken text-ak-ink-2 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <span className="ak-tiny font-semibold text-ak-ink leading-tight line-clamp-2">
          {t(item.labelKey, item.defaultLabel)}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <SearchBox value={query} onChange={setQuery} />

      {searchResults ? (
        searchResults.length === 0 ? (
          <EmptyState title={t('globalSearch.no_matches', 'No matching pages')} />
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {searchResults.map(renderTile)}
          </div>
        )
      ) : (
        GROUP_ORDER.map((group) => {
          const items = grouped[group.key];
          if (!items || items.length === 0) return null;
          return (
            <section key={group.key} className="space-y-2">
              <h2 className="ak-tiny font-bold text-ak-muted px-0.5">{t(group.labelKey)}</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {items.map(renderTile)}
              </div>
            </section>
          );
        })
      )}

      <Card padding="md">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="ak-body font-semibold text-ak-ink">{t('shell.simple_view')}</div>
            <p className="ak-tiny text-ak-muted mt-0.5">{t('shell.simple_view_desc')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={simpleMode}
            aria-label={t('shell.simple_view')}
            onClick={() => setSimpleMode(!simpleMode)}
            className={[
              'w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center',
              simpleMode ? 'bg-ak-red-solid justify-end' : 'bg-ak-sunken border border-ak-line justify-start',
            ].join(' ')}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow-xs block" />
          </button>
        </div>
      </Card>
    </div>
  );
}

export function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('shell.more')}>
      <MoreView onSelect={onClose} />
    </Sheet>
  );
}

export function MorePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="max-w-3xl mx-auto px-4 py-5 space-y-4">
      <PageHeader title={t('shell.more')} backTo={() => navigate(-1)} />
      <MoreView />
    </div>
  );
}
