import { Building2, CheckCircle2, ChevronRight, Clock, CreditCard, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function DashFeeds() {
  const {
    setActiveTab,
    recentGyms,
    recentPayments,
    expiringSubs,
    recentAdminActions,
    gyms,
    setRegisterModalOpen,
    setSelectedGymForDetails,
    handleExtend,
    getStatusBadge,
    getDaysRemaining,
  } = useAdmin();
  return (
    <>
      {/* Quick Onboarding Banner */}
      <div className="bg-red-600/10 border border-gym-red/30 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-gym-primary flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-gym-red" />
            <span>Ready to onboard a new gym partner?</span>
          </h3>
          <p className="text-xs text-gym-secondary mt-1">
            Set up gym details, auto-check unique slug, create owner credentials, and configure instant or pending subscription.
          </p>
        </div>
        <button
          onClick={() => setRegisterModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-gym-red shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>+ New Gym Onboarding</span>
        </button>
      </div>

      {/* Recent Activity Feeds Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feed 1: Recently Registered Gyms */}
        <div className="bg-gym-card border border-gym rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gym pb-3">
            <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
              <Building2 className="w-4 h-4 text-gym-red" />
              <span>Recently Registered Gyms</span>
            </h3>
            <button
              onClick={() => setActiveTab('gyms')}
              className="text-xs text-gym-red hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentGyms.length === 0 ? (
            <p className="text-xs text-gym-muted py-6 text-center">No recent gyms registered.</p>
          ) : (
            <div className="space-y-3">
              {recentGyms.map((g) => (
                <div
                  key={g.id}
                  onClick={() => {
                    const found = gyms.find((item) => item.id === g.id);
                    if (found) setSelectedGymForDetails(found);
                  }}
                  className="p-3 rounded-xl bg-gym-main border border-gym hover:border-gym-red transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gym-card border border-gym flex items-center justify-center font-bold text-xs text-gym-red shrink-0">
                      {g.name.substring(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-gym-primary truncate">{g.name}</h4>
                      <p className="text-[13px] text-gym-muted truncate">
                        /gyms/{g.slug} • {g.plan?.name || 'Standard'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {getStatusBadge(g.status)}
                    <span className="text-[13px] text-gym-muted block mt-1 tabular-nums">
                      {new Date(g.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Feed 2: Expiring Subscriptions (Next 14 Days) */}
        <div className="bg-gym-card border border-gym rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gym pb-3">
            <h3 className="text-sm font-bold text-amber-500 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>Expiring Subscriptions (Next 14 Days)</span>
            </h3>
            <span className="text-xs font-bold text-amber-500 px-2 py-0.5 rounded-full bg-amber-500/10">{expiringSubs.length} urgent</span>
          </div>

          {expiringSubs.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-8 h-8 text-emerald-500/60 mx-auto mb-2" />
              <p className="text-xs text-gym-muted">No subscriptions expiring in the next 14 days.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {expiringSubs.map((item) => {
                const daysInfo = getDaysRemaining(item.subscription_expires_at);
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-gym-main border border-amber-500/30 flex items-center justify-between gap-3"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-gym-primary">{item.name}</h4>
                      <p className="text-[13px] text-gym-muted">
                        Owner: {item.users?.[0]?.name || 'Admin'} ({item.users?.[0]?.phone || '—'})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-amber-500 px-2.5 py-1 rounded-lg bg-amber-500/15">{daysInfo.text}</span>
                      <button
                        onClick={() => handleExtend(item, 30)}
                        className="px-2.5 py-1 rounded-lg bg-gym-card hover:bg-gym-red hover:text-white border border-gym text-xs font-semibold text-gym-primary transition-colors cursor-pointer"
                      >
                        +30d
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Feed 3: Recent SaaS Payments */}
        <div className="bg-gym-card border border-gym rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gym pb-3">
            <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-500" />
              <span>Recent SaaS Payments</span>
            </h3>
            <button
              onClick={() => setActiveTab('payments')}
              className="text-xs text-gym-red hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Ledger</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentPayments.length === 0 ? (
            <p className="text-xs text-gym-muted py-6 text-center">No payment transactions yet.</p>
          ) : (
            <div className="space-y-3">
              {recentPayments.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-gym-main border border-gym flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-gym-primary block truncate">{p.gym?.name || 'Platform Tenant'}</span>
                    <span className="text-[13px] text-gym-muted font-mono">
                      Ref: {p.payload?.reference || 'Direct'} • {p.payment_method?.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-extrabold text-emerald-500 block">₹{Number(p.amount).toLocaleString('en-IN')}</span>
                    <span className="text-[13px] text-gym-muted">{new Date(p.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Feed 4: Recent Administrative Actions (Audit Trail) */}
        <div className="bg-gym-card border border-gym rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-gym pb-3">
            <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>Recent Administrative Actions</span>
            </h3>
            <button
              onClick={() => setActiveTab('audit')}
              className="text-xs text-gym-red hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Full Audit</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentAdminActions.length === 0 ? (
            <p className="text-xs text-gym-muted py-6 text-center">No administrative actions logged.</p>
          ) : (
            <div className="space-y-2.5">
              {recentAdminActions.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-gym-main border border-gym flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-gym-red font-bold text-[13px] block truncate">{log.event}</span>
                    <span className="text-[13px] text-gym-secondary truncate block">
                      By {log.user?.name || 'Super Admin'} {log.gym ? `on ${log.gym.name}` : ''}
                    </span>
                  </div>
                  <span className="text-[13px] text-gym-muted shrink-0 tabular-nums">
                    {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
