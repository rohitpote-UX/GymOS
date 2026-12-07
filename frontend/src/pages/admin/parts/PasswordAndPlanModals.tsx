import { Key, Layers, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function PasswordAndPlanModals() {
  const {
    t,
    isSubmitting,
    resetPasswordModal,
    setResetPasswordModal,
    tempPasswordResult,
    customPassword,
    setCustomPassword,
    planModalOpen,
    setPlanModalOpen,
    editingPlan,
    planForm,
    setPlanForm,
    handleResetPasswordSubmit,
    handleSavePlan,
  } = useAdmin();
  return (
    <>
      {/* =========================================================== */}
      {/* 4. RESET PASSWORD MODAL                                     */}
      {/* =========================================================== */}
      {resetPasswordModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-gym-card border border-gym rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gym">
              <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-500" />
                <span>Reset Owner Password</span>
              </h3>
              <button onClick={() => setResetPasswordModal(null)} className="text-gym-muted hover:text-gym-primary cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gym-secondary">
              Reset password for owner of <span className="font-bold text-gym-primary">"{resetPasswordModal.name}"</span>. All active
              sessions will be revoked immediately for security.
            </p>

            {tempPasswordResult ? (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2">
                <span className="text-xs text-emerald-500 font-bold block">Password Successfully Reset!</span>
                <div className="bg-gym-main p-2.5 rounded-lg border border-gym font-mono text-sm text-gym-primary select-all text-center">
                  {tempPasswordResult}
                </div>
                <p className="text-[11px] text-gym-muted">Share this temporary password securely with the gym owner.</p>
              </div>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gym-muted mb-1">
                    Set Custom Password (or leave empty to auto-generate)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generate secure password"
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetPasswordModal(null)}
                    className="px-4 py-2 rounded-xl bg-gym-main border border-gym hover:bg-gym-card text-gym-secondary text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? 'Resetting...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* =========================================================== */}
      {/* 5. CREATE / EDIT SAAS PLAN MODAL                            */}
      {/* =========================================================== */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-gym-card border border-gym rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gym">
              <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
                <Layers className="w-4 h-4 text-gym-red" />
                <span>{editingPlan ? 'Edit SaaS Plan' : 'Create New Plan'}</span>
              </h3>
              <button onClick={() => setPlanModalOpen(false)} className="text-gym-muted hover:text-gym-primary cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gym-primary mb-1">Plan Code *</label>
                <input
                  type="text"
                  required
                  disabled={!!editingPlan}
                  value={planForm.code}
                  onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })}
                  placeholder="starter-plan"
                  className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary font-mono disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gym-primary mb-1">Plan Display Name *</label>
                <input
                  type="text"
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  placeholder="Starter Fitness"
                  className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gym-primary mb-1">Price (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gym-primary mb-1">Interval *</label>
                  <select
                    value={planForm.interval}
                    onChange={(e) => setPlanForm({ ...planForm, interval: e.target.value })}
                    className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
                  >
                    <option value="month">Monthly</option>
                    <option value="year">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gym-primary mb-1">Branch Limit *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={planForm.branch_limit}
                    onChange={(e) => setPlanForm({ ...planForm, branch_limit: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gym-primary mb-1">Member Limit *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={planForm.member_limit}
                    onChange={(e) => setPlanForm({ ...planForm, member_limit: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gym">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gym-main border border-gym hover:bg-gym-card text-gym-secondary text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-gym-red"
                >
                  {isSubmitting ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
