import { Edit2, Layers, Plus, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function PlansTab() {
  const { t, gyms, plans, setPlanModalOpen, setEditingPlan, setPlanForm, handleDeletePlan } = useAdmin();
  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-gym-primary flex items-center gap-2">
              <Layers className="w-5 h-5 text-gym-red" />
              <span>SaaS Subscription Plans & Licensing</span>
            </h2>
            <p className="text-xs text-gym-secondary">
              Manage pricing tiers, multi-branch entitlements, and module limits for gym partners.
            </p>
          </div>

          <button
            onClick={() => {
              setEditingPlan(null);
              setPlanForm({
                code: 'pro-tier',
                name: 'Pro Partner',
                price: 2499,
                interval: 'month',
                branch_limit: 3,
                member_limit: 500,
              });
              setPlanModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 shadow-gym-red cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Plan</span>
          </button>
        </div>

        {/* Plans Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((p) => (
            <div
              key={p.id}
              className="bg-gym-card border border-gym rounded-2xl p-6 flex flex-col justify-between space-y-4 hover:border-gym-red transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-gym-red font-bold">{p.code}</span>
                  <span className="px-2 py-0.5 rounded-full text-[13px] font-bold bg-gym-main text-gym-secondary border border-gym">
                    {p.gyms_count || 0} gyms subscribed
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-gym-primary">{p.name}</h3>

                <div className="flex items-baseline gap-1 py-1">
                  <span className="text-sm font-bold text-gym-red">₹</span>
                  <span className="text-3xl font-extrabold text-gym-primary">{Number(p.price).toLocaleString('en-IN')}</span>
                  <span className="text-xs text-gym-muted">/{p.interval}</span>
                </div>

                <div className="space-y-2 pt-2 border-t border-gym text-xs text-gym-secondary">
                  <div className="flex items-center justify-between">
                    <span>Branch Limit:</span>
                    <span className="font-bold text-gym-primary">{p.branch_limit} Location(s)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Member Limit:</span>
                    <span className="font-bold text-gym-primary">{p.member_limit} Members</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gym flex items-center justify-end gap-2">
                <button
                  onClick={() => {
                    setEditingPlan(p);
                    setPlanForm({
                      code: p.code,
                      name: p.name,
                      price: p.price,
                      interval: p.interval,
                      branch_limit: p.branch_limit,
                      member_limit: p.member_limit,
                    });
                    setPlanModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-gym-main border border-gym hover:border-gym-red text-gym-secondary hover:text-gym-primary text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Plan</span>
                </button>
                <button
                  onClick={() => handleDeletePlan(p.id)}
                  className="p-1.5 rounded-lg bg-gym-main border border-gym hover:border-rose-500 text-gym-secondary hover:text-rose-500 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
