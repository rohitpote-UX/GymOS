import { useTranslation } from 'react-i18next';
import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import PageSkeleton from './components/PageSkeleton';
import UpdateBanner from './components/UpdateBanner';
import OutboxPanel from './components/feedback/OutboxPanel';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { UiModeProvider } from './context/UiModeContext';
import Login from './pages/Login';
import { FirstRunGate } from './features/onboarding/FirstRunGate';

const loadLayout = () => import('./components/Layout');
const loadToday = () => import('./pages/today/TodayPage');
const loadDashboard = () => import('./pages/Dashboard');
const loadMembers = () => import('./pages/Members');
const loadPayments = () => import('./pages/Payments');
const loadAttendance = () => import('./pages/Attendance');
const loadTrainerPortal = () => import('./pages/TrainerPortal');
const loadWorkoutPlans = () => import('./pages/WorkoutPlans');
const loadMemberPortal = () => import('./pages/MemberPortal');

const Layout = lazy(loadLayout);
const ActionCenter = lazy(() => import('./pages/ActionCenter'));
const AiAdvisor = lazy(() => import('./pages/advisor/AdvisorPage'));
const Attendance = lazy(loadAttendance);
const KioskPage = lazy(() => import('./pages/attendance/KioskPage'));
const Billing = lazy(() => import('./pages/billing/BillingPage'));
const Branches = lazy(() => import('./pages/branches/BranchesPage'));
const CashClosing = lazy(() => import('./pages/CashClosing'));
const Dashboard = lazy(loadDashboard);
const TodayPage = lazy(loadToday);
const MorePage = lazy(() => import('./components/shell/MoreSheet').then((m) => ({ default: m.MorePage })));
const DietPlans = lazy(() => import('./pages/DietPlans'));
const ExerciseLibrary = lazy(() => import('./pages/ExerciseLibrary'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Inventory = lazy(() => import('./pages/stock/StockPage'));
const Leads = lazy(() => import('./pages/enquiries/EnquiriesPage'));
const EnquiryPublic = lazy(() => import('./pages/enquiries/EnquiryPublic'));
const MemberPortal = lazy(loadMemberPortal);
const MemberLogin = lazy(() => import('./pages/member/MemberLogin'));
const MemberAccess = lazy(() => import('./pages/member/MemberAccess'));
const Members = lazy(loadMembers);
const MemberImport = lazy(() => import('./features/import/ImportPage'));
const SetupPage = lazy(() => import('./features/onboarding/SetupPage'));
const MembershipPlans = lazy(() => import('./pages/plans/PlansPage'));
const Payments = lazy(loadPayments);
const PendingPayments = lazy(() => import('./pages/PendingPayments'));
const PlanExpired = lazy(() => import('./pages/PlanExpired'));
const Pos = lazy(() => import('./pages/shop/ShopPage'));
const Profitability = lazy(() => import('./pages/Profitability'));
const Purchases = lazy(() => import('./pages/stock/SuppliersPage'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/settings/SettingsPage'));
const Staff = lazy(() => import('./pages/staff/StaffPage'));
const SupportTickets = lazy(() => import('./pages/support/SupportPage'));
const TrainerPortal = lazy(loadTrainerPortal);
const Trainers = lazy(() => import('./pages/Trainers'));
const VisitorPasses = lazy(() => import('./pages/VisitorPasses'));
const WhatsAppAutomation = lazy(() => import('./pages/WhatsAppAutomation'));
const WorkoutPlans = lazy(loadWorkoutPlans);
const SelfCheckIn = lazy(() => import('./pages/SelfCheckIn'));
const CounterPage = lazy(() => import('./features/counter/CounterPage'));
const ReceiptPublic = lazy(() => import('./pages/ReceiptPublic'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const DevKit = import.meta.env.DEV ? lazy(() => import('./pages/dev/Kit')) : null;

const hasGymModule = (user: ReturnType<typeof useAuth>['user'], key: string): boolean => {
  const mods = (user?.gym as { modules?: string[] | Record<string, boolean> | null } | undefined)?.modules;
  if (!mods) return true;
  if (Array.isArray(mods)) return mods.includes(key);
  if (typeof mods === 'object') return mods[key] !== false;
  return true;
};

const StaffIndexRoute: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role;
  const fallback = hasGymModule(user, 'members') ? '/members' : '/support';

  if (role === 'front_desk' || role === 'receptionist') {
    const target = hasGymModule(user, 'attendance') ? '/attendance' : fallback;
    return <Navigate to={target} replace />;
  }

  if (role === 'accountant') {
    const target = hasGymModule(user, 'finance') ? '/payments' : fallback;
    return <Navigate to={target} replace />;
  }

  if (role === 'inventory_manager') {
    const target = hasGymModule(user, 'pos_inventory') ? '/inventory' : fallback;
    return <Navigate to={target} replace />;
  }

  return (
    <FirstRunGate>
      <TodayPage />
    </FirstRunGate>
  );
};

const LazyLayoutShell: React.FC = () => (
  <Suspense fallback={<PageSkeleton />}>
    <Layout />
  </Suspense>
);

const OutletSuspense: React.FC = () => (
  <ErrorBoundary>
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  </ErrorBoundary>
);

const IDLE_PREFETCH_BY_ROLE: Record<string, Array<() => Promise<unknown>>> = {
  gym_owner: [loadToday, loadMembers, loadPayments],
  branch_manager: [loadToday, loadMembers, loadPayments],
  front_desk: [loadAttendance, loadMembers, loadPayments],
  receptionist: [loadAttendance, loadMembers, loadPayments],
  trainer: [loadTrainerPortal, loadMembers, loadWorkoutPlans],
  member: [loadMemberPortal],
};

const AppRoutes: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  useEffect(() => {
    const role = user?.role;
    if (!role) return;
    const loaders = IDLE_PREFETCH_BY_ROLE[role];
    if (!loaders || loaders.length === 0) return;

    const runPrefetch = () => {
      loaders.forEach((load) => {
        load().catch(() => {});
      });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(runPrefetch, { timeout: 2500 });
      return () => win.cancelIdleCallback?.(id);
    }

    const timer = window.setTimeout(runPrefetch, 1200);
    return () => window.clearTimeout(timer);
  }, [user?.role]);

  return (
    <Routes>
      {/* Public QR Self-Attendance Endpoints (Camera Scan / PWA) */}
      <Route element={<OutletSuspense />}>
        <Route path="/enquiry/:gymSlug/:branchCode" element={<EnquiryPublic />} />
        <Route path="/checkin/:gymSlug/:branchCode" element={<SelfCheckIn />} />
        <Route path="/check-in/:gymSlug/:branchCode" element={<SelfCheckIn />} />
        <Route path="/checkin/:token" element={<SelfCheckIn />} />
        <Route path="/check-in/:token" element={<SelfCheckIn />} />
        <Route path="/self-check-in/:token" element={<SelfCheckIn />} />
        <Route path="/r/:payment" element={<ReceiptPublic />} />
        <Route path="/m/login" element={<MemberLogin />} />
        <Route path="/m/:token" element={<MemberAccess />} />
        {import.meta.env.DEV && DevKit && <Route path="/dev/kit" element={<DevKit />} />}
      </Route>

      {!user ? (
        <Route path="*" element={<ErrorBoundary><Login /></ErrorBoundary>} />
      ) : user.role === 'super_admin' ? (
        <Route element={<OutletSuspense />}>
          <Route path="/super-admin" element={<AdminDashboard />} />
          <Route path="/super-admin/exercise-library" element={<AdminDashboard initialTab="exercise-library" />} />
          <Route path="/admin" element={<Navigate to="/super-admin" replace />} />
          <Route path="*" element={<Navigate to="/super-admin" replace />} />
        </Route>
      ) : user.gym?.expired ? (
        <Route element={<LazyLayoutShell />}>
          <Route element={<OutletSuspense />}>
            <Route path="/billing" element={<Billing />} />
            <Route path="*" element={<PlanExpired />} />
          </Route>
        </Route>
      ) : user.role === 'member' ? (
        <Route element={<OutletSuspense />}>
          <Route path="/portal" element={<MemberPortal />} />
          <Route
            path="/support"
            element={
              <div className="min-h-screen bg-ak-bg text-ak-ink">
                <div className="max-w-4xl mx-auto px-4 pt-3">
                  <Link
                    to="/portal"
                    className="inline-flex items-center gap-1.5 ak-small font-semibold text-ak-ink-2 hover:text-ak-ink"
                  >
                    {t('ui.back', '← Back')}
                  </Link>
                </div>
                <SupportTickets />
              </div>
            }
          />
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Route>
      ) : user.role === 'trainer' ? (
        <Route element={<LazyLayoutShell />}>
          <Route element={<OutletSuspense />}>
            <Route path="/trainer-portal" element={<TrainerPortal />} />
            <Route path="/trainer-portal/member/:memberId" element={<TrainerPortal />} />
            <Route path="/workouts" element={<WorkoutPlans />} />
            <Route path="/diets" element={<DietPlans />} />
            <Route path="/exercise-library" element={<ExerciseLibrary />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/members" element={<Members />} />
            <Route path="/members/:id" element={<Members />} />
            <Route path="/support" element={<SupportTickets />} />
            <Route path="/more" element={<MorePage />} />
            <Route path="*" element={<Navigate to="/trainer-portal" replace />} />
          </Route>
        </Route>
      ) : (
        /* Regular Staff & Owner Dashboard Routes */
        <>
          <Route element={<OutletSuspense />}>
            <Route path="/counter" element={<CounterPage />} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/attendance/kiosk" element={<KioskPage />} />
          </Route>
          <Route element={<LazyLayoutShell />}>
          <Route element={<OutletSuspense />}>
            {/* Core BI & Action Center */}
            <Route index element={<StaffIndexRoute />} />
            <Route path="/business" element={<Dashboard />} />
            <Route path="/more" element={<MorePage />} />
            <Route path="/action-center" element={<ActionCenter />} />
            <Route path="/ai-advisor" element={<AiAdvisor />} />
            <Route path="/whatsapp" element={<WhatsAppAutomation />} />
            <Route path="/reminders" element={<WhatsAppAutomation />} />
            <Route path="/support" element={<SupportTickets />} />

            {/* Portals (cross-accessible to owners & managers for testing/preview) */}
            <Route path="/portal" element={<MemberPortal />} />
            <Route path="/trainer-portal" element={<TrainerPortal />} />
            <Route path="/trainer-portal/member/:memberId" element={<TrainerPortal />} />

            {/* Operational Modules */}
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/visitor-passes" element={<VisitorPasses />} />
            <Route path="/members" element={<Members />} />
            <Route path="/members/:id" element={<Members />} />
            <Route
              path="/members/import"
              element={
                // Same rule as MemberImportController: owner, super admin or branch manager.
                ['gym_owner', 'super_admin', 'branch_manager'].includes(user.role)
                  ? <MemberImport />
                  : <Navigate to="/members" replace />
              }
            />
            <Route path="/workouts" element={<WorkoutPlans />} />
            <Route path="/diets" element={<DietPlans />} />
            <Route path="/exercise-library" element={<ExerciseLibrary />} />
            <Route path="/pos" element={<Pos />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/purchases" element={<Purchases />} />
            <Route path="/profitability" element={<Profitability />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/pending-payments" element={<PendingPayments />} />
            <Route path="/invoices" element={<PendingPayments />} />
            <Route path="/cash-closing" element={<CashClosing />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/plans" element={<MembershipPlans />} />
            <Route path="/trainers" element={<Trainers />} />
            <Route path="/reports" element={<Reports />} />

            {/* Branch & Staff Admin */}
            {(user.role === 'gym_owner' || user.role === 'branch_manager') && (
              <>
                <Route path="/branches" element={<Branches />} />
                <Route path="/staff" element={<Staff />} />
              </>
            )}

            {/* Tenant Settings & Plan */}
            {user.role === 'gym_owner' && (
              <>
                <Route path="/billing" element={<Billing />} />
                <Route path="/settings" element={<Settings />} />
              </>
            )}

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
        </>
      )}
    </Routes>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <UiModeProvider>
            <AppRoutes />
            <UpdateBanner />
            <OutboxPanel />
          </UiModeProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
