import GymsList from './GymsList';
import { Filter, LayoutGrid, List, Plus, Search, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function GymsTab() {
  const {
    t,
    metrics,
    gyms,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    setRegisterModalOpen,
  } = useAdmin();
  return (
    <>
      <div className="space-y-5">
        {/* Control Bar: Search, Filters, Sorting & View Toggle */}
        <div className="bg-gym-card border border-gym rounded-2xl p-4 space-y-4 shadow-xs">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Bar */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gym-muted absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gyms by name, owner, email, slug..."
                className="w-full bg-gym-main border border-gym rounded-xl pl-9 pr-4 py-2 text-xs text-gym-primary placeholder:text-gym-muted focus:border-gym-red"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-2.5 text-gym-muted hover:text-gym-primary cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sorting Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gym-muted whitespace-nowrap">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-gym-main border border-gym rounded-xl px-3 py-2 text-xs text-gym-primary font-medium"
              >
                <option value="created_at">Newest Registered</option>
                <option value="subscription_expires_at">Subscription Expiry</option>
                <option value="name">Gym Name (A-Z)</option>
                <option value="members_count">Most Members</option>
              </select>

              {/* View Mode Toggle */}
              <div className="flex items-center rounded-xl bg-gym-main border border-gym p-0.5">
                <button
                  onClick={() => setViewMode('grid')}
                  title="Card Grid View"
                  className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    viewMode === 'grid' ? 'bg-gym-card text-gym-red font-bold shadow-xs' : 'text-gym-muted hover:text-gym-primary'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  title="Table List View"
                  className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    viewMode === 'table' ? 'bg-gym-card text-gym-red font-bold shadow-xs' : 'text-gym-muted hover:text-gym-primary'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              {/* + New Gym Button */}
              <button
                onClick={() => setRegisterModalOpen(true)}
                className="px-3 py-2 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 shadow-gym-red cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>+ New Gym</span>
              </button>
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 border-t border-gym">
            {[
              { id: 'all', label: 'All Gyms', count: metrics?.total_gyms },
              { id: 'active', label: 'Active', count: metrics?.active_gyms },
              { id: 'suspended', label: 'Suspended', count: metrics?.suspended_gyms },
              { id: 'expired', label: 'Expired', count: metrics?.expired_subscriptions },
              { id: 'pending', label: 'Pending', count: metrics?.pending_gyms },
              { id: 'trial', label: 'Trial', count: metrics?.trial_gyms },
            ].map((filter) => {
              const isSelected = statusFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  onClick={() => setStatusFilter(filter.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gym-red text-white shadow-xs'
                      : 'bg-gym-main text-gym-secondary hover:text-gym-primary border border-gym'
                  }`}
                >
                  <span>{filter.label}</span>
                  {filter.count !== undefined && (
                    <span
                      className={`text-[13px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-gym-card text-gym-muted'
                      }`}
                    >
                      {filter.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <GymsList />
      </div>
    </>
  );
}
