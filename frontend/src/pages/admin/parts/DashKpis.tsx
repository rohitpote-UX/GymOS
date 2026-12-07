import { ArrowRight, Building2, CheckCircle2, Clock, Filter, Key, Layers, PauseCircle, Sparkles, TrendingUp, Users } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function DashKpis() {
  const { setActiveTab, metrics, gyms, setStatusFilter } = useAdmin();
  return (
    <>
      {/* Overview KPI Cards (8 Key Metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* 1. Total Registered Gyms */}
        <div
          onClick={() => {
            setStatusFilter('all');
            setActiveTab('gyms');
          }}
          className="bg-gym-card border border-gym p-4 rounded-2xl hover:border-gym-red transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gym-secondary">Total Registered Gyms</span>
            <Building2 className="w-4 h-4 text-gym-muted group-hover:text-gym-red transition-colors" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-gym-primary">{metrics?.total_gyms || 0}</span>
            <span className="text-xs text-gym-muted">tenants</span>
          </div>
          <div className="mt-2 text-[11px] text-gym-secondary flex items-center justify-between">
            <span>View directory</span>
            <ArrowRight className="w-3 h-3 text-gym-muted group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* 2. Active Gyms */}
        <div
          onClick={() => {
            setStatusFilter('active');
            setActiveTab('gyms');
          }}
          className="bg-gym-card border border-gym p-4 rounded-2xl hover:border-emerald-500/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-500">Active Gyms</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-500">{metrics?.active_gyms || 0}</span>
            <span className="text-xs text-emerald-500/70">operating</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-500/80 flex items-center justify-between">
            <span>Filter active</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* 3. Suspended Gyms */}
        <div
          onClick={() => {
            setStatusFilter('suspended');
            setActiveTab('gyms');
          }}
          className="bg-gym-card border border-gym p-4 rounded-2xl hover:border-rose-500/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500">Suspended Gyms</span>
            <PauseCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-rose-500">{metrics?.suspended_gyms || 0}</span>
            <span className="text-xs text-rose-500/70">locked</span>
          </div>
          <div className="mt-2 text-[11px] text-rose-500/80 flex items-center justify-between">
            <span>Review suspended</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* 4. Expired Subscriptions */}
        <div
          onClick={() => {
            setStatusFilter('expired');
            setActiveTab('gyms');
          }}
          className="bg-gym-card border border-gym p-4 rounded-2xl hover:border-amber-500/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-500">Expired Subscriptions</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-500">{metrics?.expired_subscriptions || 0}</span>
            <span className="text-xs text-amber-500/70">action needed</span>
          </div>
          <div className="mt-2 text-[11px] text-amber-500/80 flex items-center justify-between">
            <span>Extend / follow up</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* 5. Total Branches */}
        <div className="bg-gym-card border border-gym p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gym-secondary">Total Branches</span>
            <Layers className="w-4 h-4 text-gym-muted" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-gym-primary">{metrics?.total_branches || 0}</span>
            <span className="text-xs text-gym-muted">facilities</span>
          </div>
          <p className="mt-2 text-[11px] text-gym-muted">Across all gym networks</p>
        </div>

        {/* 6. Total Members Across All Gyms */}
        <div className="bg-gym-card border border-gym p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gym-secondary">Total Members</span>
            <Users className="w-4 h-4 text-gym-muted" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-gym-primary">{metrics?.total_members || 0}</span>
            <span className="text-xs text-gym-muted">enrolled users</span>
          </div>
          <p className="mt-2 text-[11px] text-emerald-500 font-medium">Platform-wide fitness base</p>
        </div>

        {/* 7. Monthly Recurring Revenue (MRR) */}
        <div
          onClick={() => setActiveTab('payments')}
          className="bg-gym-card border border-gym p-4 rounded-2xl hover:border-gym-red transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gym-red">Monthly Recurring Revenue</span>
            <TrendingUp className="w-4 h-4 text-gym-red" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-sm font-bold text-gym-red">₹</span>
            <span className="text-3xl font-extrabold text-gym-primary">{Math.round(metrics?.mrr || 0).toLocaleString('en-IN')}</span>
            <span className="text-xs text-gym-muted">/mo</span>
          </div>
          <p className="mt-2 text-[11px] text-gym-secondary">Live active SaaS subscriptions</p>
        </div>

        {/* 8. New Gym Registrations (30d) */}
        <div className="bg-gym-card border border-gym p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gym-secondary">New Registrations</span>
            <Sparkles className="w-4 h-4 text-gym-red" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-gym-primary">+{metrics?.new_registrations || 0}</span>
            <span className="text-xs text-gym-muted">last 30 days</span>
          </div>
          <p className="mt-2 text-[11px] text-gym-muted">Tenant growth velocity</p>
        </div>
      </div>
    </>
  );
}
