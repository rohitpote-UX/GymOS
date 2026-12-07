import { ArrowRight, Building2, Key, PauseCircle, PlayCircle, RefreshCw, Sparkles } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function GymsList() {
  const {
    t,
    gyms,
    search,
    setSearch,
    setStatusFilter,
    viewMode,
    loading,
    setSelectedGymForDetails,
    setResetPasswordModal,
    setTempPasswordResult,
    setCustomPassword,
    handleImpersonate,
    handleSuspend,
    handleActivate,
    handleExtend,
    getStatusBadge,
    getDaysRemaining,
  } = useAdmin();
  return (
    <>
      {/* Gyms Listing */}
      {loading ? (
        <div className="py-20 text-center text-gym-muted text-xs flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-gym-red" />
          <span>Loading gym tenants directory...</span>
        </div>
      ) : gyms.length === 0 ? (
        <div className="bg-gym-card border border-gym rounded-2xl p-12 text-center space-y-3">
          <Building2 className="w-10 h-10 text-gym-muted mx-auto" />
          <h4 className="text-sm font-bold text-gym-primary">No Gyms Found</h4>
          <p className="text-xs text-gym-secondary max-w-sm mx-auto">
            {search ? `No gym matches "${search}". Try clearing your search query.` : 'No gyms match the selected status filter.'}
          </p>
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="px-4 py-2 rounded-xl bg-gym-main border border-gym text-xs font-semibold text-gym-primary hover:bg-gym-card cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* CARD GRID VIEW (EasyJar Style) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {gyms.map((gym) => {
            const owner = gym.users?.find((u) => u.role === 'gym_owner') || gym.users?.[0];
            const daysInfo = getDaysRemaining(gym.subscription_expires_at);
            const logoAsset = gym.assets?.find((a) => a.kind === 'logo');

            return (
              <div
                key={gym.id}
                className="bg-gym-card border border-gym rounded-2xl p-5 hover:border-gym-red/50 hover:shadow-[var(--ak-shadow-card)] transition-all flex flex-col justify-between space-y-4 group"
              >
                {/* Card Header: Logo, Name, Slug & Status */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {logoAsset?.path ? (
                        <img src={logoAsset.path} alt={gym.name} className="w-12 h-12 rounded-xl object-cover border border-gym shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gym-red/20 border border-gym-red/30 flex items-center justify-center font-extrabold text-sm text-gym-red shrink-0">
                          {gym.name.substring(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-gym-primary truncate group-hover:text-gym-red transition-colors">
                          {gym.name}
                        </h3>
                        <span className="text-[11px] font-mono text-gym-muted block truncate">/gyms/{gym.slug}</span>
                      </div>
                    </div>

                    <div className="shrink-0">{getStatusBadge(gym.status)}</div>
                  </div>

                  {/* Owner Information */}
                  <div className="mt-4 pt-3 border-t border-gym space-y-1 text-xs">
                    <div className="flex items-center justify-between text-gym-secondary">
                      <span className="text-gym-muted">Owner:</span>
                      <span className="font-semibold text-gym-primary truncate max-w-[180px]">{owner?.name || 'Unassigned'}</span>
                    </div>
                    <div className="flex items-center justify-between text-gym-secondary">
                      <span className="text-gym-muted">Contact:</span>
                      <span className="tabular-nums text-gym-secondary">{gym.phone || owner?.phone || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between text-gym-secondary">
                      <span className="text-gym-muted">Email:</span>
                      <span className="truncate max-w-[180px] text-gym-secondary">{gym.email || owner?.email || '—'}</span>
                    </div>
                  </div>

                  {/* Plan & Stats */}
                  <div className="mt-3 p-3 rounded-xl bg-gym-main border border-gym space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gym-red">{gym.plan?.name || 'Growth Plan'}</span>
                      <span className="text-[11px] font-bold text-gym-secondary">
                        ₹{gym.plan?.price || 0}/{gym.plan?.interval || 'mo'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gym-muted pt-1 border-t border-gym">
                      <span>Expiry:</span>
                      <span
                        className={`font-semibold ${
                          daysInfo.isExpired ? 'text-rose-500' : daysInfo.days <= 14 ? 'text-amber-500' : 'text-emerald-500'
                        }`}
                      >
                        {daysInfo.text}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gym text-center">
                      <div>
                        <span className="text-xs font-bold text-gym-primary block">{gym.branches_count || 1}</span>
                        <span className="text-[10px] text-gym-muted">Branches</span>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-gym-primary block">{gym.members_count || 0}</span>
                        <span className="text-[10px] text-gym-muted">Members</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-2 border-t border-gym flex items-center justify-between gap-1.5">
                  {/* Impersonate */}
                  <button
                    onClick={() => handleImpersonate(gym)}
                    title="Instant Support Login (Impersonate Owner)"
                    className="px-2.5 py-1.5 rounded-lg bg-gym-red-subtle hover:bg-gym-red hover:text-white border border-gym-red text-gym-red text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Login</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {/* Quick Extend +30d */}
                    <button
                      onClick={() => handleExtend(gym, 30)}
                      title="Extend Subscription 30 Days"
                      className="px-2 py-1.5 rounded-lg bg-gym-main border border-gym hover:border-emerald-500 text-gym-secondary hover:text-emerald-500 text-xs tabular-nums font-semibold transition-colors cursor-pointer"
                    >
                      +30d
                    </button>

                    {/* Reset Password */}
                    <button
                      onClick={() => {
                        setResetPasswordModal(gym);
                        setCustomPassword('');
                        setTempPasswordResult(null);
                      }}
                      title="Reset Owner Password"
                      className="p-1.5 rounded-lg bg-gym-main border border-gym hover:border-amber-500 text-gym-secondary hover:text-amber-500 transition-colors cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5" />
                    </button>

                    {/* Suspend / Activate Toggle */}
                    {gym.status === 'active' ? (
                      <button
                        onClick={() => handleSuspend(gym)}
                        title="Suspend Gym Access"
                        className="p-1.5 rounded-lg bg-gym-main border border-gym hover:border-rose-500 text-gym-secondary hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleActivate(gym)}
                        title="Activate Gym Access"
                        className="p-1.5 rounded-lg bg-gym-main border border-gym hover:border-emerald-500 text-gym-secondary hover:text-emerald-500 transition-colors cursor-pointer"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* View Details Modal */}
                    <button
                      onClick={() => setSelectedGymForDetails(gym)}
                      title="View Full Gym Details"
                      className="px-2.5 py-1.5 rounded-lg bg-gym-primary text-gym-main hover:opacity-90 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* DENSE TABLE VIEW */
        <div className="bg-gym-card border border-gym rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gym-main border-b border-gym text-gym-muted text-[10px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Gym Tenant</th>
                  <th className="py-3 px-4">Slug / Domain</th>
                  <th className="py-3 px-4">Owner Contact</th>
                  <th className="py-3 px-4">Plan & Expiry</th>
                  <th className="py-3 px-4">Branches</th>
                  <th className="py-3 px-4">Members</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gym text-gym-primary">
                {gyms.map((g) => {
                  const owner = g.users?.find((u) => u.role === 'gym_owner') || g.users?.[0];
                  const daysInfo = getDaysRemaining(g.subscription_expires_at);

                  return (
                    <tr key={g.id} className="hover:bg-gym-main/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-gym-primary block">{g.name}</span>
                        <span className="text-[10px] text-gym-muted">{g.email || g.phone}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-gym-red text-[11px]">/gyms/{g.slug}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-gym-primary block">{owner?.name || '—'}</span>
                        <span className="text-[10px] text-gym-muted">{owner?.phone || owner?.email || '—'}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-gym-primary block">{g.plan?.name || 'Standard'}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            daysInfo.isExpired ? 'text-rose-500' : daysInfo.days <= 14 ? 'text-amber-500' : 'text-emerald-500'
                          }`}
                        >
                          {daysInfo.text}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gym-secondary font-medium">{g.branches_count || 1}</td>
                      <td className="py-3.5 px-4 text-gym-secondary font-medium">{g.members_count || 0}</td>
                      <td className="py-3.5 px-4">{getStatusBadge(g.status)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleImpersonate(g)}
                            title="Impersonate Owner"
                            className="px-2 py-1 rounded bg-gym-red-subtle text-gym-red border border-gym-red text-[11px] font-semibold cursor-pointer"
                          >
                            Login
                          </button>
                          <button
                            onClick={() => handleExtend(g, 30)}
                            title="Extend 30 Days"
                            className="px-1.5 py-1 rounded bg-gym-main border border-gym text-gym-secondary text-[11px] tabular-nums cursor-pointer"
                          >
                            +30d
                          </button>
                          <button
                            onClick={() => setSelectedGymForDetails(g)}
                            title="Details"
                            className="px-2 py-1 rounded bg-gym-primary text-gym-main text-[11px] font-semibold cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
