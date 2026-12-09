import type React from 'react';
import { useTranslation } from 'react-i18next';
import { SearchBox } from '../../components/ui';
import { formatNumber } from '../../lib/formatters';
import type { MemberCounts, MemberFilterKey } from './types';

interface FilterChipsProps {
  search: string;
  setSearch: (v: string) => void;
  filter: MemberFilterKey;
  setFilter: (f: MemberFilterKey) => void;
  counts: MemberCounts;
  /** False until the first counts arrive; chips then show no number. */
  countsReady?: boolean;
  loading?: boolean;
  onSearchSubmit: (e?: React.FormEvent) => void;
}

const FILTER_OPTIONS: Array<{ key: MemberFilterKey; labelKey: string }> = [
  { key: 'all', labelKey: 'members.filter_all' },
  { key: 'due', labelKey: 'members.filter_due' },
  { key: 'ending', labelKey: 'members.filter_ending' },
  { key: 'expired', labelKey: 'members.filter_expired' },
  { key: 'absent', labelKey: 'members.filter_absent' },
  { key: 'new', labelKey: 'members.filter_new' },
  { key: 'frozen', labelKey: 'members.filter_frozen' },
];

export default function FilterChips({
  search,
  setSearch,
  filter,
  setFilter,
  counts,
  countsReady = true,
  loading = false,
  onSearchSubmit,
}: FilterChipsProps) {
  const { t, i18n } = useTranslation();

  return (
    <div className="space-y-3">
      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder={t('members.search_box')}
        loading={loading}
        onSubmit={() => onSearchSubmit()}
      />

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5" role="group" aria-label={t('members.page_title')}>
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.key;
          const count = counts[opt.key] ?? 0;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(opt.key)}
              className={[
                'min-h-[44px] px-3.5 rounded-xl border inline-flex items-center gap-1.5 ak-small font-semibold shrink-0 whitespace-nowrap cursor-pointer',
                active ? 'bg-ak-red-solid text-white border-ak-red-solid' : 'bg-ak-surface text-ak-ink-2 border-ak-line hover:bg-ak-sunken',
              ].join(' ')}
            >
              <span>{t(opt.labelKey)}</span>
              {/* No number until counts arrive: "0" would look like an empty gym. */}
              {countsReady && (
                <span className={['tabular-nums ak-tiny', active ? 'text-white/85' : 'text-ak-muted'].join(' ')}>
                  {formatNumber(count, i18n.language)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
