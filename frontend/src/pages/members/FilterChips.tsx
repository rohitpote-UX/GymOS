import React from 'react';
import { useTranslation } from 'react-i18next';
import { Coins, Search } from 'lucide-react';

interface FilterChipsProps {
  search: string;
  setSearch: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  hasDueFilter: boolean;
  setHasDueFilter: (v: boolean) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
}

export default function FilterChips({
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  hasDueFilter,
  setHasDueFilter,
  onSearchSubmit,
}: FilterChipsProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl flex flex-col md:flex-row gap-3 items-center justify-between">
      <form onSubmit={onSearchSubmit} className="relative w-full md:w-96">
        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('members.search_placeholder', 'Search by name, phone, or MEM-xxxx...')}
          className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 text-xs rounded-xl pl-9 pr-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
      </form>

      <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 text-xs rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-emerald-500"
        >
          <option value="">{t('common.all', 'All Statuses')}</option>
          <option value="active">{t('common.active', 'Active Members')}</option>
          <option value="frozen">{t('common.frozen', 'Frozen Subscriptions')}</option>
          <option value="expired">{t('common.expired', 'Expired Plans')}</option>
          <option value="inactive">{t('common.inactive', 'Inactive')}</option>
        </select>

        <button
          onClick={() => setHasDueFilter(!hasDueFilter)}
          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
            hasDueFilter
              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/50'
              : 'bg-slate-50 dark:bg-ak-surface text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>{t('action_center.tab_dues', 'Pending Dues Only')}</span>
        </button>
      </div>
    </div>
  );
}
