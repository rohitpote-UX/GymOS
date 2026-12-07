import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Filter,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
  AlertCircle,
  MapPin,
  Phone,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import api, { errorMessage } from '../api/client';
import { toast } from '../components/feedback/feedbackStore';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../lib/formatters';

interface VisitorPassItem {
  id: number;
  pass_code: string;
  full_name: string;
  phone: string;
  email?: string;
  gender?: string;
  base_amount: number;
  gst_rate: number;
  gst_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: 'paid' | 'pending' | 'failed' | 'refunded';
  valid_on: string;
  check_in_at?: string;
  expires_at?: string;
  notes?: string;
  branch?: {
    id: number;
    name: string;
    code?: string;
  };
  attendance_log?: {
    id: number;
    check_in_at: string;
    method: string;
  };
  creator?: {
    id: number;
    name: string;
  };
}

interface StatsData {
  today_passes_count: number;
  today_revenue: number;
  today_pending: number;
  month_passes_count: number;
}

export default function VisitorPasses() {
  const { t, i18n } = useTranslation();
  const { activeBranchId, user } = useAuth();
  const branches = user?.branches || [];

  const [passes, setPasses] = useState<VisitorPassItem[]>([]);
  const [stats, setStats] = useState<StatsData>({
    today_passes_count: 0,
    today_revenue: 0,
    today_pending: 0,
    month_passes_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [timeframe, setTimeframe] = useState<'today' | 'this_week' | 'this_month' | 'all'>('today');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Walk-in Registration Modal
  const [walkInModalOpen, setWalkInModalOpen] = useState(false);
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    branch_id: activeBranchId || (branches[0]?.id ?? 1),
    full_name: '',
    phone: '',
    email: '',
    gender: 'male',
    emergency_contact: '',
    payment_method: 'cash',
    notes: '',
  });

  // Receipt Modal
  const [receiptPass, setReceiptPass] = useState<VisitorPassItem | null>(null);

  const fetchPasses = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: any = {
        timeframe,
        status: statusFilter,
      };
      if (search.trim()) params.search = search.trim();

      const res = await api.get('/visitor-passes', { params });
      setPasses(res.data.data || []);
      if (res.data.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPasses();
  }, [timeframe, statusFilter, activeBranchId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPasses();
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInForm.full_name.trim() || !walkInForm.phone.trim()) {
      toast.error(t('visitor.fill_name_phone', 'Please fill in visitor full name and mobile number.'));
      return;
    }

    try {
      setSubmittingWalkIn(true);
      const res = await api.post('/visitor-passes/manual-register', walkInForm);
      setWalkInModalOpen(false);
      setWalkInForm({
        branch_id: activeBranchId || (branches[0]?.id ?? 1),
        full_name: '',
        phone: '',
        email: '',
        gender: 'male',
        emergency_contact: '',
        payment_method: 'cash',
        notes: '',
      });
      fetchPasses();
      setReceiptPass(res.data.pass);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmittingWalkIn(false);
    }
  };

  return (
    <div className="p-3 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ak-line dark:border-ak-line">
        <div className="space-y-1">
          <h1 className="text-gym-title font-display font-bold text-ak-ink dark:text-ak-ink flex items-center gap-2">
            <Ticket className="w-6 h-6 text-ak-red" />
            <span>{t('att.one_day_visitor_passes', 'One-Day Visitor Passes')}</span>
          </h1>
          <p className="text-gym-sub">
            {t('att.track_qr_self_purchased_passes', 'Track QR self-purchased passes, monitor visitor attendance, and register counter walk-ins')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchPasses}
            className="btn-gym-secondary text-xs min-h-[38px] px-3.5 py-2 cursor-pointer flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('att.refresh', 'Refresh')}</span>
          </button>

          <button
            onClick={() => setWalkInModalOpen(true)}
            className="btn-gym-primary text-xs min-h-[38px] px-4 py-2 cursor-pointer flex items-center gap-2 shadow-[var(--ak-shadow-card)]"
          >
            <Plus className="w-4 h-4" />
            <span>{t('att.register_walk_in_visitor', '+ Register Walk-In Visitor')}</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[13px] font-bold">{t('att.today_s_paid_passes', 'Today\'s Paid Passes')}</span>
            <Ticket className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.today_passes_count}
          </div>
          <span className="text-[13px] text-slate-400 mt-1 block">{t('att.checked_in_paid_today', 'Checked-in & paid today')}</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[13px] font-bold">{t('att.today_s_revenue', 'Today\'s Revenue')}</span>
            <Wallet className="w-4 h-4 text-ak-red" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            ₹{stats.today_revenue.toLocaleString('en-IN')}
          </div>
          <span className="text-[13px] text-emerald-600 dark:text-emerald-400 mt-1 block font-semibold">
            {t('att.from_1_day_pass_entries', 'From 1-day pass entries')}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[13px] font-bold">{t('att.month_total_passes', 'Month Total Passes')}</span>
            <Users className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.month_passes_count}
          </div>
          <span className="text-[13px] text-slate-400 mt-1 block">{t('att.calendar_month_walk_ins', 'Calendar month walk-ins')}</span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[13px] font-bold">{t('att.pending_orders', 'Pending Orders')}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
            {stats.today_pending}
          </div>
          <span className="text-[13px] text-slate-400 mt-1 block">{t('att.awaiting_checkout_completion', 'Awaiting checkout completion')}</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-ak-line flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Timeframe Tabs */}
        <div className="flex items-center gap-1 bg-slate-200/80 dark:bg-ak-surface p-1 rounded-xl text-xs overflow-x-auto">
          {(['today', 'this_week', 'this_month', 'all'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-3 py-1.5 rounded-lg font-bold transition capitalize cursor-pointer shrink-0 ${
                timeframe === tf
                  ? 'bg-white dark:bg-ak-sunken text-ak-red dark:text-ak-red shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tf.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Status Dropdown & Search Bar */}
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            <option value="all">{t('att.all_statuses', 'All Statuses')}</option>
            <option value="paid">{t('att.paid_verified', 'Paid & Verified')}</option>
            <option value="pending">{t('att.pending_payment', 'Pending Payment')}</option>
            <option value="failed">{t('att.failed_revoked', 'Failed / Revoked')}</option>
          </select>

          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('att.search_visitor_phone_pass_code', 'Search visitor, phone, pass code...')}
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-ak-red"
            />
          </form>
        </div>
      </div>

      {/* Main Passes Table */}
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-ak-red" />
            <span>{t('att.loading_visitor_passes', 'Loading visitor passes...')}</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-rose-500 text-xs">
            {error}
          </div>
        ) : passes.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Ticket className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('att.no_visitor_passes_found_for', 'No visitor passes found for this filter.')}
            </p>
            <p className="text-[13px] text-slate-400">
              {t('att.walk_in_visitors_can_buy', 'Walk-in visitors can buy passes via the branch QR poster or counter registration.')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-ak-surface text-slate-500 text-[13px] border-b border-slate-200 dark:border-ak-line">
                <tr>
                  <th className="py-3 px-4">{t('att.pass_code', 'Pass Code')}</th>
                  <th className="py-3 px-4">{t('att.visitor_name_phone', 'Visitor Name & Phone')}</th>
                  <th className="py-3 px-4">{t('att.branch', 'Branch')}</th>
                  <th className="py-3 px-4">{t('att.check_in_time_2', 'Check-in Time')}</th>
                  <th className="py-3 px-4">{t('att.amount_tax', 'Amount & Tax')}</th>
                  <th className="py-3 px-4">{t('att.payment', 'Payment')}</th>
                  <th className="py-3 px-4 text-right">{t('att.actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-ak-line">
                {passes.map((pass) => (
                  <tr key={pass.id} className="hover:bg-slate-50/60 dark:hover:bg-ak-sunken/50">
                    <td className="py-3 px-4 font-mono font-bold text-ak-red dark:text-ak-red">
                      {pass.pass_code}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {pass.full_name}
                      </span>
                      <span className="text-[13px] text-slate-400 tabular-nums">
                        {pass.phone} {pass.gender ? `• ${pass.gender}` : ''}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {pass.branch?.name || 'Main Club'}
                    </td>
                    <td className="py-3 px-4">
                      {pass.check_in_at ? (
                        <>
                          <span className="font-semibold text-slate-900 dark:text-slate-200 block">
                            {new Date(pass.check_in_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="text-[13px] text-slate-400">
                            {formatDate(pass.valid_on)}
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400 text-[13px]">{t('att.not_checked_in', 'Not checked in')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900 dark:text-white block tabular-nums">
                        ₹{pass.total_amount}
                      </span>
                      <span className="text-[13px] text-slate-400">
                        {t('att.base', 'Base: ₹')}{pass.base_amount} {t('att.gst', '+ GST ₹')}{pass.gst_amount}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[13px] font-bold ${
                            pass.payment_status === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : pass.payment_status === 'pending'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {pass.payment_status}
                        </span>
                        <span className="text-[13px] text-slate-400 capitalize">
                          ({pass.payment_method})
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setReceiptPass(pass)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-ak-sunken hover:bg-slate-200 dark:hover:bg-ak-sunken text-slate-700 dark:text-slate-300 text-[13px] font-bold cursor-pointer transition"
                      >
                        {t('att.receipt', 'Receipt')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: REGISTER WALK-IN VISITOR (COUNTER CASH / UPI)          */}
      {/* ============================================================== */}
      {walkInModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-ak-line rounded-[1.25rem] p-6 w-full max-w-lg shadow-[var(--ak-shadow-card)] space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-ak-line">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-red-500/10 text-ak-red">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t('att.register_walk_in_visitor_pass', 'Register Walk-In Visitor Pass')}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {t('att.counter_registration_for_guest_with', 'Counter registration for guest with instant pass and attendance log')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setWalkInModalOpen(false)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWalkInSubmit} className="space-y-3.5">
              {branches.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.select_facility_branch', 'Select Facility Branch')}</label>
                  <select
                    value={walkInForm.branch_id}
                    onChange={(e) => setWalkInForm({ ...walkInForm, branch_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.visitor_full_name', 'Visitor Full Name *')}</label>
                  <input
                    type="text"
                    required
                    value={walkInForm.full_name}
                    onChange={(e) => setWalkInForm({ ...walkInForm, full_name: e.target.value })}
                    placeholder={t('att.e_g_sameer_patel', 'e.g. Sameer Patel')}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.mobile_number', 'Mobile Number *')}</label>
                  <input
                    type="tel"
                    required
                    value={walkInForm.phone}
                    onChange={(e) => setWalkInForm({ ...walkInForm, phone: e.target.value })}
                    placeholder="e.g. 98220 99881"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.email_address', 'Email Address')}</label>
                  <input
                    type="email"
                    value={walkInForm.email}
                    onChange={(e) => setWalkInForm({ ...walkInForm, email: e.target.value })}
                    placeholder="visitor@gmail.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.gender', 'Gender')}</label>
                  <select
                    value={walkInForm.gender}
                    onChange={(e) => setWalkInForm({ ...walkInForm, gender: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="male">{t('att.male', 'Male')}</option>
                    <option value="female">{t('att.female', 'Female')}</option>
                    <option value="other">{t('att.other', 'Other')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.payment_method', 'Payment Method')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['cash', 'upi', 'pos_card'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setWalkInForm({ ...walkInForm, payment_method: m })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        walkInForm.payment_method === m
                          ? 'bg-ak-red-solid text-white border-red-500'
                          : 'bg-slate-100 dark:bg-ak-surface border-slate-200 dark:border-ak-line text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">{t('att.reception_notes', 'Reception Notes')}</label>
                <input
                  type="text"
                  value={walkInForm.notes}
                  onChange={(e) => setWalkInForm({ ...walkInForm, notes: e.target.value })}
                  placeholder={t('att.e_g_friend_of_member', 'e.g. Friend of member ICF-0012')}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-ak-line rounded-xl text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-ak-line">
                <button
                  type="button"
                  onClick={() => setWalkInModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-ak-surface text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t('att.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingWalkIn}
                  className="px-5 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shadow-[var(--ak-shadow-card)]"
                >
                  {submittingWalkIn ? 'Issuing Pass...' : 'Issue Pass & Check In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: PRINTABLE VISITOR PASS RECEIPT                        */}
      {/* ============================================================== */}
      {receiptPass && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-[1.25rem] p-6 sm:p-8 w-full max-w-sm shadow-[var(--ak-shadow-card)] space-y-4 text-center border-2 border-slate-200">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span className="text-[13px] font-extrabold text-emerald-600">
                {t('att.official_gym_pass_receipt', 'Official Gym Pass Receipt')}
              </span>
              <button
                onClick={() => setReceiptPass(null)}
                className="text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {receiptPass.full_name}
              </h3>
              <p className="text-xs font-mono font-bold text-ak-red mt-0.5">
                {t('att.pass_code_2', 'Pass Code:')} {receiptPass.pass_code}
              </p>
            </div>

            {/* QR Pass */}
            <div className="p-3 bg-white border border-slate-200 rounded-2xl inline-block shadow-sm">
              <QRCodeSVG
                value={`VISITOR:${receiptPass.pass_code}`}
                size={160}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="text-left bg-slate-50 rounded-xl p-3.5 space-y-2 text-xs border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('att.validity', 'Validity:')}</span>
                <span className="font-bold text-slate-800">{t('att.today', 'Today (')}{formatDate(receiptPass.valid_on)})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('att.total_paid', 'Total Paid:')}</span>
                <span className="font-bold text-slate-900">₹{receiptPass.total_amount} {t('att.incl_gst', '(Incl. GST)')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('att.method_2', 'Method:')}</span>
                <span className="font-semibold text-slate-700">{receiptPass.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t('att.branch_2', 'Branch:')}</span>
                <span className="font-semibold text-slate-700">{receiptPass.branch?.name}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>{t('att.print_pass', 'Print Pass')}</span>
              </button>
              <button
                onClick={() => setReceiptPass(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                {t('att.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
