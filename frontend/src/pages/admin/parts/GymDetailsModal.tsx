import { Building2, Crown, Key, Layers, Lock, Phone, Sparkles, Users, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function GymDetailsModal() {
  const {
    t,
    gyms,
    selectedGymForDetails,
    setSelectedGymForDetails,
    setResetPasswordModal,
    setTempPasswordResult,
    setCustomPassword,
    gymModuleToggles,
    setGymModuleToggles,
    savingModules,
    handleImpersonate,
    handleSuspend,
    handleActivate,
    handleExtend,
    handleSaveModules,
    getStatusBadge,
    getDaysRemaining,
  } = useAdmin();
  return (
    <>
      {selectedGymForDetails && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-gym-card border border-gym rounded-[1.25rem] w-full max-w-3xl shadow-[var(--ak-shadow-card)] overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Drawer Header */}
            <div className="p-5 sm:p-6 bg-gym-main border-b border-gym flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gym-red-subtle border border-gym-red flex items-center justify-center font-extrabold text-gym-red text-base">
                  {selectedGymForDetails.name.substring(0, 2)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-gym-primary">{selectedGymForDetails.name}</h3>
                    {getStatusBadge(selectedGymForDetails.status)}
                  </div>
                  <p className="text-xs font-mono text-gym-red">/gyms/{selectedGymForDetails.slug}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleImpersonate(selectedGymForDetails)}
                  className="px-3 py-1.5 rounded-xl bg-gym-red text-white text-xs font-bold flex items-center gap-1 shadow-gym-red cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Impersonate Owner</span>
                </button>

                <button
                  onClick={() => setSelectedGymForDetails(null)}
                  className="p-2 rounded-xl bg-gym-card border border-gym text-gym-muted hover:text-gym-primary cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer Content */}
            <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Section 1: Tenant Information & Owner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-gym-main border border-gym space-y-2">
                  <h4 className="text-xs font-bold text-gym-red flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Gym Information</span>
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gym-muted">Phone:</span>
                      <span className="tabular-nums text-gym-primary">{selectedGymForDetails.phone || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gym-muted">Email:</span>
                      <span className="text-gym-primary">{selectedGymForDetails.email || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gym-muted">Address:</span>
                      <span className="text-gym-primary">{selectedGymForDetails.address || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gym-muted">Registered On:</span>
                      <span className="tabular-nums text-gym-primary">
                        {new Date(selectedGymForDetails.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gym-main border border-gym space-y-2">
                  <h4 className="text-xs font-bold text-gym-red flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Owner Account</span>
                  </h4>
                  {selectedGymForDetails.users?.[0] ? (
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gym-muted">Full Name:</span>
                        <span className="font-bold text-gym-primary">{selectedGymForDetails.users[0].name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gym-muted">Login Email:</span>
                        <span className="font-mono text-gym-primary">{selectedGymForDetails.users[0].email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gym-muted">Phone:</span>
                        <span className="tabular-nums text-gym-primary">{selectedGymForDetails.users[0].phone || '—'}</span>
                      </div>
                      <div className="pt-2">
                        <button
                          onClick={() => {
                            setResetPasswordModal(selectedGymForDetails);
                            setCustomPassword('');
                            setTempPasswordResult(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-gym-card border border-gym text-xs font-semibold text-amber-500 hover:border-amber-500 flex items-center gap-1 cursor-pointer"
                        >
                          <Key className="w-3 h-3" />
                          <span>Reset Owner Password</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-gym-muted">No primary owner account bound.</p>
                  )}
                </div>
              </div>

              {/* Section 2: Subscription & Quick Extension */}
              <div className="p-4 rounded-2xl bg-gym-main border border-gym space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-gym-red flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" />
                    <span>SaaS Subscription & Expiry</span>
                  </h4>
                  <span className="text-xs font-bold text-gym-primary">Plan: {selectedGymForDetails.plan?.name || 'Growth Plan'}</span>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-gym text-xs">
                  <div>
                    <span className="text-gym-muted block">Expires At:</span>
                    <span className="tabular-nums font-bold text-gym-primary">
                      {selectedGymForDetails.subscription_expires_at
                        ? new Date(selectedGymForDetails.subscription_expires_at).toLocaleString()
                        : 'Lifetime / Uncapped'}
                    </span>
                    <span className="text-[11px] text-gym-muted block mt-0.5">
                      {getDaysRemaining(selectedGymForDetails.subscription_expires_at).text}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gym-muted">Quick Extend:</span>
                    <button
                      onClick={() => handleExtend(selectedGymForDetails, 15)}
                      className="px-2.5 py-1 rounded-lg bg-gym-card border border-gym hover:border-emerald-500 text-gym-primary text-xs font-semibold cursor-pointer"
                    >
                      +15d
                    </button>
                    <button
                      onClick={() => handleExtend(selectedGymForDetails, 30)}
                      className="px-2.5 py-1 rounded-lg bg-gym-card border border-gym hover:border-emerald-500 text-gym-primary text-xs font-semibold cursor-pointer"
                    >
                      +30d
                    </button>
                    <button
                      onClick={() => handleExtend(selectedGymForDetails, 90)}
                      className="px-2.5 py-1 rounded-lg bg-gym-card border border-gym hover:border-emerald-500 text-gym-primary text-xs font-semibold cursor-pointer"
                    >
                      +90d
                    </button>
                  </div>
                </div>
              </div>

              {/* Section 3: Platform Module Entitlements (Toggles) */}
              <div className="p-4 rounded-2xl bg-gym-main border border-gym space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-gym-red flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Platform Feature Entitlements</span>
                    </h4>
                    <p className="text-[11px] text-gym-muted mt-0.5">
                      Super Admin overrides for enabling/disabling specific OS modules for this tenant.
                    </p>
                  </div>

                  <button
                    onClick={handleSaveModules}
                    disabled={savingModules}
                    className="px-3.5 py-1.5 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold transition-opacity cursor-pointer disabled:opacity-50"
                  >
                    {savingModules ? 'Saving...' : 'Save Toggles'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gym">
                  {[
                    { key: 'module_ai_advisor', label: 'AI Business Advisor' },
                    { key: 'module_whatsapp', label: 'WhatsApp Automation' },
                    { key: 'module_inventory_pos', label: 'Store POS & Inventory' },
                    { key: 'module_crm_leads', label: 'CRM & Lead Followups' },
                    { key: 'module_member_portal', label: 'Member Self-Service Portal' },
                    { key: 'module_trainer_portal', label: 'Trainer & PT Portal' },
                  ].map((mod) => (
                    <label
                      key={mod.key}
                      className="flex items-center justify-between p-3 rounded-xl bg-gym-card border border-gym text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-gym-primary">{mod.label}</span>
                      <input
                        type="checkbox"
                        checked={gymModuleToggles[mod.key] ?? true}
                        onChange={(e) =>
                          setGymModuleToggles({
                            ...gymModuleToggles,
                            [mod.key]: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-red-600 rounded cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Section 4: Security & Tenant Actions */}
              <div className="p-4 rounded-2xl bg-gym-main border border-gym flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gym-primary block">Tenant Status Control</span>
                  <span className="text-[11px] text-gym-muted">Lock or unlock platform operations for this tenant.</span>
                </div>

                <div>
                  {selectedGymForDetails.status === 'active' ? (
                    <button
                      onClick={() => handleSuspend(selectedGymForDetails)}
                      className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 hover:bg-rose-500 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Suspend Gym
                    </button>
                  ) : (
                    <button
                      onClick={() => handleActivate(selectedGymForDetails)}
                      className="px-4 py-2 rounded-xl bg-ak-green-tint border border-ak-green/30 text-ak-green hover:bg-ak-surface text-xs font-bold transition-colors cursor-pointer"
                    >
                      Activate Gym
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
