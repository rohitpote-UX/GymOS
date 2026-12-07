import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Coins,
  MessageCircle,
  Receipt,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  TrendingDown,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatNumber } from '../lib/formatters';

interface OwnerDashboardData {
  period: string;
  date_range?: { from: string; to: string };
  executive_kpis: {
    total_members: number;
    active_members: number;
    new_members: number;
    expiring_memberships: number;
    today_attendance: number;
    currently_inside: number;
    membership_collections: number;
    revenue_growth_percent: number;
    outstanding_dues: number;
    supplement_sales: number;
    supplement_collections: number;
    supplement_cogs: number;
    supplement_gross_profit: number;
    supplement_gross_margin_percent: number;
    total_expenses: number;
    operating_profit: number;
    operating_margin_percent: number;
    total_leads: number;
    converted_leads: number;
    conversion_rate: number;
  };
  branch_performance: Array<{
    id: number;
    name: string;
    code?: string;
    active_members: number;
    collections: number;
    supplement_sales: number;
    expenses: number;
    operating_profit: number;
  }>;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6 animate-pulse" aria-busy="true">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card-gym h-36 space-y-3">
            <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-neutral-800" />
            <div className="h-8 w-1/2 rounded bg-slate-200 dark:bg-neutral-800" />
            <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-neutral-800" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card-gym h-16">
            <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-neutral-800" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { activeBranch, activeBranchId } = useAuth();
  const [data, setData] = useState<OwnerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Period Filter: 'today' | 'yesterday' | 'this_week' | 'this_month' | 'custom'
  const [period, setPeriod] = useState<string>('this_month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Setup Guide Banner State (collapsible so KPIs remain top-most on mobile)
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(() => {
    return localStorage.getItem('gym_setup_guide_dismissed') !== 'true';
  });
  const [setupExpanded, setSetupExpanded] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 768 : true;
  });

  const dismissSetupGuide = () => {
    setShowSetupGuide(false);
    localStorage.setItem('gym_setup_guide_dismissed', 'true');
  };

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, any> = { period };
      if (period === 'custom') {
        params.from = customFrom;
        params.to = customTo;
      }
      if (activeBranchId) {
        params.branch_id = activeBranchId;
      }
      const res = await api.get('/owner-dashboard', { params });
      setData(res.data);
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [period, activeBranchId]);

  const kpis = data?.executive_kpis;
  const expiringCount = kpis?.expiring_memberships ?? 0;
  const duesCount = (kpis?.outstanding_dues ?? 0) > 0 ? 1 : 0;
  const leadsCount = kpis?.total_leads ?? 0;
  const revenueGrowth = kpis?.revenue_growth_percent ?? 0;
  const isNewGym = kpis?.total_members === 0;
  const totalAttentionCount = (expiringCount > 0 ? 1 : 0) + duesCount;

  // Guide a brand-new gym through setup: open the checklist once we know there are no members
  useEffect(() => {
    if (isNewGym) setSetupExpanded(true);
  }, [isNewGym]);

  const setupGuide = showSetupGuide && (
        <div className="card-gym p-3.5 sm:p-5 bg-red-500/5 border-ak-red/25 dark:border-ak-red/25 relative">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSetupExpanded(!setupExpanded)}
              className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-gym-red-subtle text-gym-red flex items-center justify-center font-bold shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-ak-ink truncate">
                  {t('dashboard.setup_checklist_title', 'Quick Start: Set Up Your Gym')}
                </h3>
                <p className="text-[13px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                  {t('dashboard.setup_checklist_sub', 'Follow these simple steps to start running your gym effortlessly')}
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                  setupExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              onClick={dismissSetupGuide}
              className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-800/60 transition-colors shrink-0 cursor-pointer"
              title={t('dashboard.dismiss_guide', 'Dismiss')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {setupExpanded && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-ak-line">
              {[
                { num: '1', titleKey: 'dashboard.step_plans', defaultTitle: 'Add Membership Plans', descKey: 'dashboard.step_plans_desc', defaultDesc: 'Monthly, 3-Month, or Annual fees', to: '/plans' },
                { num: '2', titleKey: 'dashboard.step_staff', defaultTitle: 'Add Staff & Trainers', descKey: 'dashboard.step_staff_desc', defaultDesc: 'Login access for staff & coaches', to: '/staff' },
                { num: '3', titleKey: 'dashboard.step_member', defaultTitle: 'Add First Member', descKey: 'dashboard.step_member_desc', defaultDesc: 'Register with phone & plan', to: '/members?action=new' },
                { num: '4', titleKey: 'dashboard.step_attendance', defaultTitle: 'Daily Attendance', descKey: 'dashboard.step_attendance_desc', defaultDesc: 'Name search or QR pass scan', to: '/attendance' },
              ].map((step) => (
                <Link
                  key={step.num}
                  to={step.to}
                  className="bg-slate-50 dark:bg-ak-surface hover:bg-slate-100 dark:hover:bg-neutral-800/60 border border-slate-200 dark:border-ak-line hover:border-gym-red/40 rounded-xl p-2.5 sm:p-3.5 transition-all group flex items-center sm:items-start gap-2.5"
                >
                  <div className="w-6 h-6 rounded-lg bg-gym-red-subtle text-gym-red flex items-center justify-center shrink-0 font-display font-bold text-xs">
                    {step.num}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-ak-ink group-hover:text-gym-red transition-colors truncate">
                      {t(step.titleKey, step.defaultTitle)}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 text-[13px] mt-0.5 line-clamp-1 hidden sm:block">
                      {t(step.descKey, step.defaultDesc)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      );

  return (
    <div className="w-full min-w-0 p-3 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* 1. CLEAN MOBILE-FIRST HEADER & PRIMARY ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-slate-200 dark:border-ak-line">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl md:text-gym-title font-display font-bold text-slate-900 dark:text-ak-ink truncate">
              {t('shell.business', 'Business')}
            </h1>
            {activeBranch && (
              <span className="badge-gym-neutral truncate max-w-[140px] sm:max-w-none hidden sm:inline-flex">
                {activeBranch.name}
              </span>
            )}
            <span className="badge-gym-red shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-ak-red-solid dark:bg-ak-red-solid animate-pulse" />
              <span>{t('common.live_badge', 'Live')}</span>
            </span>
          </div>
          <p className="text-gym-sub text-xs hidden sm:block">
            {t('dashboard.subtitle', "Today's performance, actions needed, and next steps")}
          </p>
        </div>

        {/* Action Buttons (Bounded Grid on Mobile — Zero Clipping) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto min-w-0">
          <Link
            to="/members?action=new"
            className="btn-gym-primary w-full sm:w-auto justify-center shadow-gym-red min-w-0"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('quickActions.add_member', 'Add Member')}</span>
          </Link>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center w-full sm:w-auto min-w-0">
            <Link
              to="/attendance"
              className="btn-gym-secondary w-full sm:w-auto min-w-0 justify-center px-2.5 sm:px-4"
            >
              <CalendarCheck className="w-4 h-4 text-ak-red dark:text-ak-red shrink-0" />
              <span className="truncate">{t('common.attendance', 'Attendance')}</span>
            </Link>
            <Link
              to="/payments?action=new"
              className="btn-gym-secondary w-full sm:w-auto min-w-0 justify-center px-2.5 sm:px-4"
            >
              <Receipt className="w-4 h-4 text-ak-red dark:text-ak-red shrink-0" />
              <span className="truncate">{t('nav.bottom_fees', 'Collect Fee')}</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
          <button
            onClick={fetchDashboard}
            className="text-[13px] font-bold underline shrink-0 cursor-pointer"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      {isNewGym && setupGuide}

      {/* 2. PERIOD SELECTION STRIP (Strictly Contained) */}
      <div className="card-gym p-2.5 sm:p-3.5 w-full min-w-0 overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 w-full min-w-0 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
          <span className="text-gym-micro shrink-0 px-1 hidden sm:inline">
            {t('common.timeframe', 'Timeframe')}:
          </span>
          {[
            { id: 'today', label: t('common.today', 'Today') },
            { id: 'yesterday', label: t('common.yesterday', 'Yesterday') },
            { id: 'this_week', label: t('common.this_week', 'This Week') },
            { id: 'this_month', label: t('common.this_month', 'This Month') },
            { id: 'custom', label: t('common.custom_range', 'Custom') },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setPeriod(btn.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 min-h-[44px] flex items-center justify-center ${
                period === btn.id
                  ? 'bg-gym-red text-white shadow-gym-red'
                  : 'bg-slate-50 dark:bg-ak-surface text-slate-600 dark:text-ak-muted hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-ak-line'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs w-full md:w-auto">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="flex-1 min-w-[120px] px-2.5 py-1.5 bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-lg text-slate-900 dark:text-white text-xs"
            />
            <span className="text-slate-500 dark:text-slate-400">{t('common.to', 'to')}</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="flex-1 min-w-[120px] px-2.5 py-1.5 bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-lg text-slate-900 dark:text-white text-xs"
            />
            <button
              onClick={fetchDashboard}
              className="btn-gym-primary px-3 py-1.5 text-xs"
            >
              {t('common.apply', 'Apply')}
            </button>
          </div>
        )}

        <div className="text-gym-sub text-[13px] tabular-nums hidden md:block shrink-0">
          {data?.date_range ? `${data.date_range.from} → ${data.date_range.to}` : ''}
        </div>
      </div>

      {/* Never show zero figures or "all clear" before real data has arrived */}
      {!data && loading && <DashboardSkeleton />}

      {data && (
        <>
      {/* 3. HERO KPI CARDS FIRST (Above the Fold on Mobile!) */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-gym-section text-slate-900 dark:text-ak-ink font-bold flex items-center gap-2">
            <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-gym-red shrink-0" />
            <span>{t('dashboard.how_is_gym_doing', 'How is your gym performing?')}</span>
          </h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {/* Card 1: Active Members */}
          <div className="card-gym p-3.5 sm:p-5 flex flex-col justify-between hover:border-gym-red/40 transition-all">
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-gym-micro truncate">
                  {t('dashboard.active_members', 'Active Members')}
                </span>
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gym-red shrink-0" />
              </div>
              <div className="text-2xl sm:text-gym-hero font-display font-bold text-slate-900 dark:text-ak-ink mt-1.5 truncate flex items-baseline">
                <span>{formatNumber(kpis?.active_members ?? 0, i18n.language)}</span>
                <span className="text-xs sm:text-sm font-sans font-normal text-slate-500 dark:text-slate-400 ml-1">
                  /{formatNumber(kpis?.total_members ?? 0, i18n.language)}
                </span>
              </div>
              <p className="text-[13px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                +{formatNumber(kpis?.new_members ?? 0, i18n.language)} {t('common.new_badge', 'new')}
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-ak-line">
              <Link
                to="/members"
                className="text-[13px] sm:text-xs text-gym-red hover:opacity-80 font-semibold flex items-center gap-1"
              >
                <span className="truncate">{t('dashboard.view_members', 'Members')}</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Card 2: Today's Attendance */}
          <div className="card-gym p-3.5 sm:p-5 flex flex-col justify-between hover:border-gym-red/40 transition-all">
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-gym-micro truncate">
                  {t('dashboard.today_attendance', "Today's Visits")}
                </span>
                <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-500 shrink-0" />
              </div>
              <div className="text-2xl sm:text-gym-hero font-display font-bold text-slate-900 dark:text-ak-ink mt-1.5 truncate">
                {formatNumber(kpis?.today_attendance ?? 0, i18n.language)}
              </div>
              <p className="text-gym-red font-semibold text-[13px] sm:text-xs flex items-center gap-1 mt-0.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-gym-red animate-pulse shrink-0" />
                <span className="truncate">{formatNumber(kpis?.currently_inside ?? 0, i18n.language)} {t('attendance.inside_now', 'inside')}</span>
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-ak-line">
              <Link
                to="/attendance"
                className="text-[13px] sm:text-xs text-gym-red hover:opacity-80 font-semibold flex items-center gap-1"
              >
                <span className="truncate">{t('attendance.check_in', 'Check-in')}</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Card 3: Fee Collections */}
          <div className="card-gym p-3.5 sm:p-5 flex flex-col justify-between hover:border-gym-red/40 transition-all">
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-gym-micro truncate">
                  {t('dashboard.fees_collected_today', 'Collected')}
                </span>
                <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gym-red shrink-0" />
              </div>
              <div className="text-xl sm:text-gym-hero font-display font-bold text-gym-red mt-1.5 tabular-nums truncate">
                {formatCurrency(kpis?.membership_collections ?? 0, i18n.language)}
              </div>
              <p className={`text-[13px] sm:text-xs font-semibold mt-0.5 truncate ${revenueGrowth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {revenueGrowth >= 0 ? '+' : ''}{revenueGrowth}%
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-ak-line">
              <Link
                to="/payments?action=new"
                className="text-[13px] sm:text-xs text-gym-red hover:opacity-80 font-semibold flex items-center gap-1"
              >
                <span className="truncate">{t('quickActions.collect_payment', 'Collect Fee')}</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Card 4: Pending Fees to Collect */}
          <div className="card-gym p-3.5 sm:p-5 flex flex-col justify-between hover:border-amber-500/40 transition-all">
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-gym-micro truncate">
                  {t('dashboard.pending_fees_label', 'Pending Dues')}
                </span>
                <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 shrink-0" />
              </div>
              <div className="text-xl sm:text-gym-hero font-display font-bold text-amber-600 dark:text-amber-400 mt-1.5 tabular-nums truncate">
                {formatCurrency(kpis?.outstanding_dues ?? 0, i18n.language)}
              </div>
              <p className="text-[13px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate hidden sm:block">
                {t('actionCenter.members_owing', 'Members owing')}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 truncate sm:hidden">
                {t('common.udhar', 'Udhar')}
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-ak-line">
              <Link
                to="/pending-payments"
                className="text-[13px] sm:text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1"
              >
                <span className="truncate">{t('dashboard.view_and_collect', 'View & Collect')}</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4. WHAT NEEDS MY ATTENTION (Actionable Triage Cards) */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-gym-section text-slate-900 dark:text-ak-ink font-bold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
            <span>{t('dashboard.what_needs_attention', 'Needs Your Attention')}</span>
          </h2>
          <Link
            to="/action-center"
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 shrink-0"
          >
            <span>{t('nav.action_center', 'All')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {totalAttentionCount === 0 && leadsCount === 0 ? (
          <div className="card-gym p-3.5 sm:p-4 bg-emerald-500/10 border-emerald-500/25 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-medium">
              {t('dashboard.all_good_no_issues', 'All clear! No urgent actions pending.')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="card-gym p-3.5 sm:p-4 border-amber-500/30 flex items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-ak-ink truncate">
                    {formatNumber(expiringCount, i18n.language)} {t('dashboard.expiring_memberships', 'Expiring')}
                  </span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 text-[13px] pl-4 truncate">
                  {t('actionCenter.need_renewals', 'Next 7 days')}
                </p>
              </div>
              <Link
                to="/action-center?search=expiring"
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold transition-colors shrink-0"
              >
                {t('members.renew_membership', 'Renew')}
              </Link>
            </div>

            <div className="card-gym p-3.5 sm:p-4 border-rose-500/30 flex items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-ak-ink truncate">
                    {formatCurrency(kpis?.outstanding_dues ?? 0, i18n.language)} {t('dashboard.pending_fees_label', 'Due')}
                  </span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 text-[13px] pl-4 truncate">
                  {t('actionCenter.members_owing', 'Gym & store dues')}
                </p>
              </div>
              <Link
                to="/pending-payments"
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors shrink-0"
              >
                {t('members.collect_due', 'Collect')}
              </Link>
            </div>

            <div className="card-gym p-3.5 sm:p-4 border-blue-500/30 flex items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-ak-ink truncate">
                    {formatNumber(leadsCount, i18n.language)} {t('nav.leads', 'Enquiries')}
                  </span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 text-[13px] pl-4 truncate">
                  {kpis?.conversion_rate ?? 0}{t('ui.conversion', '% conversion')}
                </p>
              </div>
              <Link
                to="/leads"
                className="px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 text-xs font-bold transition-colors shrink-0"
              >
                {t('leads.follow_up', 'Follow Up')}
              </Link>
            </div>
          </div>
        )}
      </div>

        </>
      )}

      {/* 5. QUICK NEXT ACTIONS GRID */}
      <div className="space-y-3 sm:space-y-4">
        <h2 className="text-base sm:text-gym-section text-slate-900 dark:text-ak-ink font-bold flex items-center gap-2">
          <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-gym-red shrink-0" />
          <span>{t('dashboard.quick_next_actions', 'Quick Actions')}</span>
        </h2>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3.5">
          <Link
            to="/members?action=new"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-gym-red-subtle group-hover:bg-ak-red-solid/20 text-gym-red flex items-center justify-center transition-colors shrink-0">
              <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-gym-red transition-colors line-clamp-1">
              {t('quickActions.add_member', 'Add Member')}
            </span>
          </Link>

          <Link
            to="/attendance"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-sky-500/10 group-hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center transition-colors shrink-0">
              <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-sky-500 transition-colors line-clamp-1">
              {t('attendance.check_in', 'Attendance')}
            </span>
          </Link>

          <Link
            to="/payments?action=new"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-500/10 group-hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-colors shrink-0">
              <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-amber-500 transition-colors line-clamp-1">
              {t('nav.bottom_fees', 'Collect Fee')}
            </span>
          </Link>

          <Link
            to="/pos"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-purple-500/10 group-hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center transition-colors shrink-0">
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-purple-500 transition-colors line-clamp-1">
              {t('nav.pos', 'Store POS')}
            </span>
          </Link>

          <Link
            to="/expenses"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-rose-500/10 group-hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center transition-colors shrink-0">
              <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-rose-500 transition-colors line-clamp-1">
              {t('quickActions.add_expense', 'Expenses')}
            </span>
          </Link>

          <Link
            to="/whatsapp"
            className="card-gym-interactive p-2.5 sm:p-4 flex flex-col items-center justify-center text-center space-y-1.5 group min-h-[78px] sm:min-h-[106px]"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-gym-red-subtle group-hover:bg-ak-red-solid/20 text-gym-red flex items-center justify-center transition-colors shrink-0">
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[13px] sm:text-xs font-bold text-slate-900 dark:text-ak-ink group-hover:text-gym-red transition-colors line-clamp-1">
              {t('nav.whatsapp', 'WhatsApp')}
            </span>
          </Link>
        </div>
      </div>

      {/* 6. COLLAPSIBLE GUIDED ONBOARDING CHECKLIST (shown first for a brand-new gym, see above) */}
      {data && !isNewGym && setupGuide}

      {/* 7. FINANCIAL FORMULA BREAKDOWN */}
      {data && (
      <div className="card-gym p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-ak-line">
          <div>
            <h3 className="text-sm sm:text-gym-card-title font-bold text-slate-900 dark:text-ak-ink flex items-center gap-2">
              <Coins className="w-4 h-4 text-gym-red shrink-0" />
              <span>{t('dashboard.operating_profit', 'Operating Profit')}</span>
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-[13px] hidden sm:block mt-0.5">
              ({t('dashboard.monthly_collections', 'Collections')} + {t('dashboard.supplement_sales', 'POS Profit')}) − {t('dashboard.monthly_expenses', 'Expenses')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 text-xs">
          <div className="bg-slate-50 dark:bg-ak-surface p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-ak-line space-y-1 min-w-0">
            <span className="text-gym-micro block truncate">
              1. {t('dashboard.monthly_collections', 'Collections')}
            </span>
            <div className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-ak-ink tabular-nums truncate">
              {formatCurrency(kpis?.membership_collections ?? 0, i18n.language)}
            </div>
            <span className="text-slate-500 dark:text-slate-400 text-[13px] hidden sm:block">{t('ui.memberships_renewals', 'Memberships & renewals')}</span>
          </div>

          <div className="bg-slate-50 dark:bg-ak-surface p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-ak-line space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-gym-micro text-sky-600 dark:text-sky-400 truncate">
                2. {t('dashboard.supplement_sales', 'Store Profit')}
              </span>
              <span className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                {kpis?.supplement_gross_margin_percent ?? 0}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-ak-ink tabular-nums truncate">
              {formatCurrency(kpis?.supplement_gross_profit ?? 0, i18n.language)}
            </div>
            <span className="text-slate-500 dark:text-slate-400 text-[13px] hidden sm:block">
              {t('ui.sales', 'Sales')} {formatCurrency(kpis?.supplement_sales ?? 0, i18n.language)}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-ak-surface p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-ak-line space-y-1 min-w-0">
            <span className="text-gym-micro text-rose-600 dark:text-rose-400 block truncate">
              3. {t('dashboard.monthly_expenses', 'Expenses')}
            </span>
            <div className="text-lg sm:text-xl font-bold font-display text-rose-600 dark:text-rose-400 tabular-nums truncate">
              − {formatCurrency(kpis?.total_expenses ?? 0, i18n.language)}
            </div>
            <span className="text-slate-500 dark:text-slate-400 text-[13px] hidden sm:block">{t('ui.rent_salaries_utilities', 'Rent, salaries & utilities')}</span>
          </div>

          <div className="bg-gym-red-subtle p-3 sm:p-4 rounded-xl border border-gym-red/30 space-y-1 min-w-0">
            <span className="text-gym-micro text-gym-red block truncate">
              {t('dashboard.operating_profit', 'Net Profit')}
            </span>
            <div className="text-lg sm:text-xl font-bold font-display text-gym-red tabular-nums truncate">
              = {formatCurrency(kpis?.operating_profit ?? 0, i18n.language)}
            </div>
            <span className="text-slate-600 dark:text-slate-300 text-[13px] hidden sm:block">{t('ui.operating_surplus', 'Operating surplus')}</span>
          </div>
        </div>
      </div>
      )}

      {/* 8. MULTI-BRANCH PERFORMANCE MATRIX (Cards on Mobile, Table on Desktop) */}
      {data?.branch_performance && data.branch_performance.length > 0 && (
        <div className="card-gym p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-ak-line">
            <div>
              <h3 className="text-sm sm:text-gym-card-title font-bold text-slate-900 dark:text-ak-ink flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gym-red shrink-0" />
                <span>{t('dashboard.branch_performance', 'Branch Performance')}</span>
              </h3>
            </div>
          </div>

          {/* Mobile Branch Cards (< sm) */}
          <div className="sm:hidden space-y-2.5">
            {data.branch_performance.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <span className="w-2 h-2 rounded-full bg-gym-red shrink-0" />
                    <span>{b.name}</span>
                  </div>
                  <span className="tabular-nums font-bold text-gym-red">
                    {formatCurrency(b.operating_profit, i18n.language)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[13px] pt-1 border-t border-slate-200 dark:border-ak-line">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('ui.members', 'Members')}</span>
                    <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                      {formatNumber(b.active_members, i18n.language)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('ui.collected', 'Collected')}</span>
                    <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(b.collections, i18n.language)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 dark:text-slate-400 block">{t('ui.expenses', 'Expenses')}</span>
                    <span className="tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      {formatCurrency(b.expenses, i18n.language)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (sm+) */}
          <div className="hidden sm:block overflow-x-auto no-scrollbar">
            <table className="w-full text-left text-xs min-w-[550px] md:min-w-0">
              <thead className="bg-slate-100 dark:bg-neutral-900/60 text-slate-600 dark:text-ak-muted text-[13px]">
                <tr>
                  <th className="p-3.5">{t('dashboard.col_branch', 'Branch')}</th>
                  <th className="p-3.5">{t('dashboard.col_active_members', 'Active Members')}</th>
                  <th className="p-3.5">{t('dashboard.col_collections', 'Collections')}</th>
                  <th className="p-3.5">{t('dashboard.col_supplements', 'Store Sales')}</th>
                  <th className="p-3.5">{t('dashboard.col_expenses', 'Expenses')}</th>
                  <th className="p-3.5 text-right">{t('dashboard.col_profit', 'Operating Profit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-ak-line text-slate-900 dark:text-ak-ink">
                {data.branch_performance.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/40 transition-colors">
                    <td className="p-3.5 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gym-red" />
                      <span>{b.name}</span>
                      {b.code && (
                        <span className="badge-gym-neutral font-mono text-[13px]">
                          {b.code}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 tabular-nums">
                      {formatNumber(b.active_members, i18n.language)}
                    </td>
                    <td className="p-3.5 tabular-nums text-gym-red font-semibold">
                      {formatCurrency(b.collections, i18n.language)}
                    </td>
                    <td className="p-3.5 tabular-nums">
                      {formatCurrency(b.supplement_sales, i18n.language)}
                    </td>
                    <td className="p-3.5 tabular-nums text-rose-600 dark:text-rose-400">
                      {formatCurrency(b.expenses, i18n.language)}
                    </td>
                    <td className="p-3.5 tabular-nums text-right font-bold text-gym-red">
                      {formatCurrency(b.operating_profit, i18n.language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
