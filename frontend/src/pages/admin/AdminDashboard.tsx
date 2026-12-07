import React, { lazy, Suspense } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  Crown,
  Layers,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Video,
  X,
} from 'lucide-react';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { AdminContext, useAdminState } from './AdminContext';
import type { AdminTabType } from './adminTypes';

export type * from './adminTypes';

const AdminExerciseLibrary = lazy(() => import('./AdminExerciseLibrary'));
const DashboardTab = lazy(() => import('./parts/DashboardTab'));
const GymsTab = lazy(() => import('./parts/GymsTab'));
const PlansTab = lazy(() => import('./parts/PlansTab'));
const PaymentsTab = lazy(() => import('./parts/PaymentsTab'));
const TicketsTab = lazy(() => import('./parts/TicketsTab'));
const AuditTab = lazy(() => import('./parts/AuditTab'));
const RegisterGymModal = lazy(() => import('./parts/RegisterGymModal'));
const GymDetailsModal = lazy(() => import('./parts/GymDetailsModal'));
const PasswordAndPlanModals = lazy(() => import('./parts/PasswordAndPlanModals'));

/** Super-admin console. Logic lives in useAdminCore/useAdminActions; each tab and modal is its own lazy file. */
export const AdminDashboard: React.FC<{ initialTab?: AdminTabType }> = ({ initialTab = 'dashboard' }) => {
  const admin = useAdminState(initialTab);
  const {
    t,
    logout,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    metrics,
    gyms,
    plans,
    tickets,
    toast,
    setToast,
    registerModalOpen,
    setRegisterModalOpen,
    selectedGymForDetails,
    resetPasswordModal,
    planModalOpen,
    confirmAsk,
    setConfirmAsk,
  } = admin;

  return (
    <AdminContext.Provider value={admin}>
      <div className="min-h-screen bg-gym-main text-gym-primary transition-colors duration-200">
        {/* ----------------------------------------------------------- */}
        {/* 1. TOP HEADER & BRAND BAR                                   */}
        {/* ----------------------------------------------------------- */}
        <header className="sticky top-0 z-40 bg-gym-card/95 backdrop-blur-md border-b border-gym shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16 gap-4">
              {/* Brand Logo & Platform Title */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-ak-red-solid dark:bg-ak-red-solid flex items-center justify-center font-bold text-white shadow-[var(--ak-shadow-card)]">
                  <Crown className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold tracking-tight text-gym-primary">GymOS</span>
                    <span className="text-[13px] font-bold px-2 py-0.5 rounded-md bg-gym-red-subtle text-gym-red border border-gym-red">
                      Super Admin
                    </span>
                  </div>
                  <p className="text-[13px] text-gym-muted hidden sm:block">Multi-Tenant Platform Control Plane & SaaS Billing</p>
                </div>
              </div>

              {/* Global Actions */}
              <div className="flex items-center gap-2.5">
                {/* Theme Switcher */}
                <button
                  onClick={toggleTheme}
                  title="Toggle Theme"
                  className="p-2 rounded-xl bg-gym-main border border-gym text-gym-secondary hover:text-gym-primary hover:bg-gym-card transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
                </button>

                {/* Language Switcher */}
                <LanguageSwitcher variant="dropdown" />

                {/* + New Gym Button */}
                <button
                  onClick={() => setRegisterModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-gym-red cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">+ New Gym</span>
                  <span className="sm:hidden">New Gym</span>
                </button>

                {/* Admin Profile & Logout */}
                <div className="flex items-center gap-2 pl-2 border-l border-gym">
                  <div className="w-8 h-8 rounded-full bg-gym-red-subtle border border-gym-red flex items-center justify-center text-xs font-bold text-gym-red">
                    SA
                  </div>
                  <button
                    onClick={() => logout()}
                    title="Sign Out"
                    className="p-2 rounded-xl bg-gym-main border border-gym text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Navigation Bar / Tabs */}
            <nav className="flex items-center gap-1 -mb-px overflow-x-auto no-scrollbar border-t border-gym pt-2">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, count: null },
                { id: 'gyms', label: 'Gyms', icon: Building2, count: metrics?.total_gyms ?? gyms.length },
                { id: 'exercise-library', label: 'Exercise Videos', icon: Video, count: null },
                { id: 'plans', label: 'Subscription Plans', icon: Layers, count: plans.length },
                { id: 'payments', label: 'Payments', icon: CreditCard, count: null },
                { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy, count: tickets.length },
                { id: 'audit', label: 'Activity Logs', icon: ShieldCheck, count: null },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'border-gym-red text-gym-red bg-gym-red-subtle/50'
                        : 'border-transparent text-gym-secondary hover:text-gym-primary hover:border-gym'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-gym-red' : 'text-gym-muted'}`} />
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`text-[13px] px-1.5 py-0.2 rounded-full font-bold ${
                          isActive ? 'bg-gym-red text-white' : 'bg-gym-main text-gym-secondary border border-gym'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* ----------------------------------------------------------- */}
        {/* TOAST NOTIFICATION                                          */}
        {/* ----------------------------------------------------------- */}
        {toast && (
          <div className="fixed top-20 right-4 z-50 max-w-md animate-in fade-in slide-in-from-top-3 duration-200">
            <div
              className={`p-3.5 rounded-xl border text-xs shadow-[var(--ak-shadow-card)] flex items-center justify-between gap-3 ${
                toast.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                  : toast.type === 'info'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : toast.type === 'info' ? (
                  <Sparkles className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span className="font-medium">{toast.message}</span>
              </div>
              <button onClick={() => setToast(null)} className="text-gym-muted hover:text-gym-primary cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* MAIN CONTENT AREA                                           */}
        {/* ----------------------------------------------------------- */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* ========================================================= */}
          {/* TAB 1: DASHBOARD (OVERVIEW)                               */}
          {/* ========================================================= */}
          <Suspense fallback={<div className="py-20 text-center text-gym-muted text-xs">Loading…</div>}>
            {activeTab === 'dashboard' && <DashboardTab />}
            {activeTab === 'gyms' && <GymsTab />}
            {activeTab === 'plans' && <PlansTab />}
            {activeTab === 'payments' && <PaymentsTab />}
            {activeTab === 'tickets' && <TicketsTab />}
            {activeTab === 'audit' && <AuditTab />}
            {activeTab === 'exercise-library' && <AdminExerciseLibrary />}
          </Suspense>
        </main>

        <Suspense fallback={null}>
          {registerModalOpen && <RegisterGymModal />}
          {selectedGymForDetails && <GymDetailsModal />}
          {(resetPasswordModal || planModalOpen) && <PasswordAndPlanModals />}
        </Suspense>

        {confirmAsk && (
          <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-gym-card border border-gym rounded-2xl p-5 w-full max-w-sm space-y-4">
              <p className="text-sm text-gym-primary">{confirmAsk.text}</p>
              <div className="flex justify-end gap-2">
                <button
                  className="px-4 py-2 rounded-xl bg-gym-main border border-gym text-xs font-bold text-gym-secondary cursor-pointer"
                  onClick={() => {
                    confirmAsk.resolve(false);
                    setConfirmAsk(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 rounded-xl bg-gym-red text-white text-xs font-bold cursor-pointer"
                  onClick={() => {
                    confirmAsk.resolve(true);
                    setConfirmAsk(null);
                  }}
                >
                  Yes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminContext.Provider>
  );
};

export default AdminDashboard;
