import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dumbbell, Package, Receipt, Search, Target, Users } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { allSearchablePagesFor } from '../config/navigationConfig';
import { EmptyState, ListRow, SearchBox, Sheet, StatusPill, Tabs } from './ui';

interface SearchResultItem {
  id: number;
  title: string;
  subtitle: string;
  status?: string;
  type: 'member' | 'plan' | 'payment' | 'product' | 'lead';
  url: string;
}

interface SearchResponse {
  query: string;
  results: {
    members: SearchResultItem[];
    plans: SearchResultItem[];
    payments: SearchResultItem[];
    products: SearchResultItem[];
    leads: SearchResultItem[];
  };
  total_matches: number;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function recordIcon(type: SearchResultItem['type']) {
  switch (type) {
    case 'member': return <Users className="w-4 h-4 text-ak-red" />;
    case 'plan': return <Dumbbell className="w-4 h-4 text-ak-amber" />;
    case 'payment': return <Receipt className="w-4 h-4 text-ak-info" />;
    case 'product': return <Package className="w-4 h-4 text-ak-green" />;
    case 'lead': return <Target className="w-4 h-4 text-ak-red" />;
  }
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'member' | 'payment' | 'product' | 'lead'>('all');
  const [results, setResults] = useState<SearchResponse['results']>({
    members: [], plans: [], payments: [], products: [], leads: [],
  });

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults({ members: [], plans: [], payments: [], products: [], leads: [] });
      setLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || trimmed.length < 2) {
      setResults({ members: [], plans: [], payments: [], products: [], leads: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get<SearchResponse>('/search', { params: { q: trimmed } });
        setResults(res.data.results);
      } catch {
        // Keep page matches usable offline or on transient network error
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, isOpen]);

  const pageMatches = useMemo(() => {
    if (activeFilter !== 'all') return [];
    const q = query.trim().toLowerCase();
    const pages = allSearchablePagesFor(user);
    if (!q) return [];
    return pages.filter((p) => {
      const label = t(p.labelKey, p.defaultLabel).toLowerCase();
      return label.includes(q) || p.defaultLabel.toLowerCase().includes(q) || p.to.toLowerCase().includes(q);
    });
  }, [query, activeFilter, user, t]);

  const recordMatches = useMemo(() => {
    const all = [
      ...results.members,
      ...results.plans,
      ...results.payments,
      ...results.products,
      ...results.leads,
    ];
    return activeFilter === 'all' ? all : all.filter((item) => item.type === activeFilter);
  }, [results, activeFilter]);

  const openUrl = (url: string) => {
    onClose();
    navigate(url);
  };

  const hasQuery = query.trim().length > 0;

  return (
    <Sheet open={isOpen} onClose={onClose} title={t('common.search')} className="sm:max-w-2xl">
      <div className="space-y-3">
        <SearchBox
          value={query}
          onChange={setQuery}
          loading={loading}
          autoFocus
          placeholder={t('common.search_placeholder', 'Search members, phone, receipts, pages...')}
        />

        <Tabs
          value={activeFilter}
          onChange={setActiveFilter}
          items={[
            { value: 'all', label: t('common.all', 'All') },
            { value: 'member', label: t('shell.members') },
            { value: 'payment', label: t('shell.money') },
            { value: 'product', label: t('shell.stock') },
            { value: 'lead', label: t('shell.leads') },
          ]}
        />

        {!hasQuery ? (
          <EmptyState
            icon={<Search className="w-5 h-5" />}
            title={t('globalSearch.type_to_search', 'Type to search members, receipts, or pages')}
          />
        ) : pageMatches.length === 0 && recordMatches.length === 0 && !loading ? (
          <EmptyState title={`${t('globalSearch.no_matches', 'No matches for')} "${query}"`} />
        ) : (
          <div className="space-y-4">
            {pageMatches.length > 0 && (
              <div className="space-y-1.5">
                <div className="ak-tiny font-bold text-ak-muted px-1">{t('shell.pages_section')}</div>
                <div className="rounded-2xl border border-ak-line bg-ak-surface overflow-hidden">
                  {pageMatches.slice(0, 6).map((page) => {
                    const Icon = page.icon;
                    return (
                      <ListRow
                        key={page.id}
                        divided
                        leading={<Icon className="w-4 h-4 text-ak-red" />}
                        title={t(page.labelKey, page.defaultLabel)}
                        subtitle={page.to}
                        chevron
                        onClick={() => openUrl(page.to)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {recordMatches.length > 0 && (
              <div className="space-y-1.5">
                <div className="ak-tiny font-bold text-ak-muted px-1">{t('shell.records_section')}</div>
                <div className="rounded-2xl border border-ak-line bg-ak-surface overflow-hidden">
                  {recordMatches.map((item) => (
                    <ListRow
                      key={`${item.type}-${item.id}`}
                      divided
                      leading={recordIcon(item.type)}
                      title={item.title}
                      subtitle={item.subtitle}
                      trailing={<StatusPill status="frozen" label={item.type} />}
                      chevron
                      onClick={() => openUrl(item.url)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
};
