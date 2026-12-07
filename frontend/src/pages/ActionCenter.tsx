import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  Flame,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  User,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { formatNumber, formatDate, money } from '../lib/formatters';
import { toast } from '../components/feedback/feedbackStore';
import { Button, Card, ChoiceChips, StatusPill, type StatusKind } from '../components/ui';

interface ActionItem {
  id: number;
  type: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  description?: string;
  reference_type?: string;
  reference_id?: number;
  metadata?: Record<string, any>;
  status: 'pending' | 'in_progress' | 'resolved' | 'cancelled';
  due_date?: string;
  created_at: string;
  assignee?: {
    id: number;
    name: string;
    role: string;
  };
  resolver?: {
    id: number;
    name: string;
  };
  resolution_notes?: string;
}

interface TriageRadar {
  expiring_memberships: number;
  overdue_payments: number;
  inactive_members_10d: number;
  low_stock_items: number;
  expiring_products_30d: number;
  uncontacted_leads_24h: number;
  unresolved_tickets: number;
  pending_pt_sessions: number;
  critical_categories: number;
  warning_categories: number;
}

interface StaffMember {
  id: number;
  name: string;
  role: string;
}

export default function ActionCenter() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const { user, activeBranch } = useAuth();
  const [items, setItems] = useState<ActionItem[]>([]);
  const [radar, setRadar] = useState<TriageRadar | null>(null);
  const [attributedRevenue7d, setAttributedRevenue7d] = useState(0);
  const [outcomeLoadingId, setOutcomeLoadingId] = useState<number | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [severityFilter, setSeverityFilter] = useState<string>(searchParams.get('severity') || 'all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'fees' | 'expiring' | 'absent' | 'leads'>('all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || searchParams.get('search') || '');

  // Modals state
  const [assignModalItem, setAssignModalItem] = useState<ActionItem | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<number | ''>('');
  const [resolveModalItem, setResolveModalItem] = useState<ActionItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Item Form State
  const [newType, setNewType] = useState('manual_task');
  const [newSeverity, setNewSeverity] = useState<'critical' | 'warning' | 'info'>('warning');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAssigneeId, setNewAssigneeId] = useState<string>('');
  const [newDueDate, setNewDueDate] = useState('');

  const fetchActionCenterData = async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, string> = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      if (severityFilter !== 'all') params.severity = severityFilter;
      if (categoryFilter !== 'all') params.category = categoryFilter;

      const res = await api.get('/action-center', { params });
      setItems(res.data.items?.data || res.data.items || []);
      setRadar(res.data.radar || null);
      setAttributedRevenue7d(Number(res.data.attributed_revenue_7d || 0));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      const res = await api.get('/staff');
      setStaffList(res.data.staff || res.data.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchActionCenterData();
    fetchStaff();
  }, [statusFilter, severityFilter, categoryFilter]);

  const handleQuickOutcome = async (itemId: number, outcome: 'done' | 'later' | 'wrong_number') => {
    try {
      setOutcomeLoadingId(itemId);
      await api.post(`/action-center/${itemId}/outcome`, { outcome });
      toast.success(t('common.saved', 'Saved'));
      fetchActionCenterData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setOutcomeLoadingId(null);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalItem || !selectedStaffId) return;

    try {
      setIsSubmitting(true);
      await api.post(`/action-center/${assignModalItem.id}/assign`, {
        user_id: Number(selectedStaffId),
      });
      setAssignModalItem(null);
      fetchActionCenterData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveModalItem) return;

    try {
      setIsSubmitting(true);
      await api.post(`/action-center/${resolveModalItem.id}/resolve`, {
        resolution_notes: resolutionNotes,
      });
      setResolveModalItem(null);
      setResolutionNotes('');
      fetchActionCenterData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await api.post('/action-center', {
        type: newType,
        severity: newSeverity,
        title: newTitle,
        description: newDescription,
        assigned_to_user_id: newAssigneeId ? Number(newAssigneeId) : null,
        due_date: newDueDate || null,
      });
      setCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setNewDueDate('');
      fetchActionCenterData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredItems = items.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q) ||
      (item.assignee?.name && item.assignee.name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-ak-line dark:border-ak-line">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-gym-title font-display font-bold text-ak-ink dark:text-ak-ink flex items-center gap-2">
              <span>{t('actionCenter.title', 'Action Center')}</span>
              <span className="badge-gym-red shrink-0">
                {t('actionCenter.live_radar', 'Live Radar')}
              </span>
            </h1>
          </div>
          <p className="text-gym-sub">
            {t('actionCenter.subtitle', 'Central operations radar: triage expiring plans, dues and inactive members')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchActionCenterData()}
            className="btn-gym-secondary text-xs min-h-[38px] px-3.5 py-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('actionCenter.refresh', 'Refresh')}</span>
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="btn-gym-primary text-xs min-h-[38px] px-4 py-2 font-bold shadow-gym-red"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('actionCenter.create_action', 'Create Action')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 dark:text-rose-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Honest 7-day reminder attribution */}
      <Card variant="surface" padding="sm" className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-ak-green-tint text-ak-green flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <span className="ak-small text-ak-ink-2">
            {t('reminders.attributed_7d_label', '₹ received within 7 days of a reminder, this month')}
          </span>
        </div>
        <span className="ak-h2 tabular-nums text-ak-ink shrink-0">
          {money(attributedRevenue7d, i18n.language)}
        </span>
      </Card>

      {/* Operational Triage Radar Grid */}
      {radar && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <button
            onClick={() => setSearchQuery(searchQuery === 'expiring' ? '' : 'expiring')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'expiring'
                ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-500/30'
                : radar.expiring_memberships > 0
                ? 'border-amber-500/30 hover:border-amber-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.expiring_memberships > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.expiring_7d', 'Expiring 7D')}</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.expiring_memberships > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.expiring_memberships}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.need_renewals', 'Need renewals')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'due' ? '' : 'due')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'due'
                ? 'border-rose-400 bg-rose-500/10 ring-2 ring-rose-500/30'
                : radar.overdue_payments > 0
                ? 'border-rose-500/30 hover:border-rose-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.overdue_payments > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.overdue_dues', 'Overdue Dues')}</span>
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.overdue_payments > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.overdue_payments}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.members_owing', 'Members owing')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'inactive' ? '' : 'inactive')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'inactive'
                ? 'border-indigo-400 bg-indigo-500/10 ring-2 ring-indigo-500/30'
                : radar.inactive_members_10d > 0
                ? 'border-indigo-500/30 hover:border-indigo-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.inactive_members_10d > 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.inactive_10d', 'Inactive 10D')}</span>
              <UserMinus className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.inactive_members_10d > 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.inactive_members_10d}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.churn_danger', 'Churn danger')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'stock' ? '' : 'stock')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'stock'
                ? 'border-orange-400 bg-orange-500/10 ring-2 ring-orange-500/30'
                : radar.low_stock_items > 0
                ? 'border-orange-500/30 hover:border-orange-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.low_stock_items > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.low_stock', 'Low Stock')}</span>
              <Package className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.low_stock_items > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.low_stock_items}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.below_threshold', 'Below threshold')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'batch' ? '' : 'batch')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'batch'
                ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-500/30'
                : radar.expiring_products_30d > 0
                ? 'border-amber-500/30 hover:border-amber-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.expiring_products_30d > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.expiring_batches', 'Expiring Batches')}</span>
              <Flame className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.expiring_products_30d > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.expiring_products_30d}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.next_30_days', 'Next 30 days')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'lead' ? '' : 'lead')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'lead'
                ? 'border-sky-400 bg-sky-500/10 ring-2 ring-sky-500/30'
                : radar.uncontacted_leads_24h > 0
                ? 'border-sky-500/30 hover:border-sky-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.uncontacted_leads_24h > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.cold_leads', 'Cold Leads')}</span>
              <Users className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.uncontacted_leads_24h > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.uncontacted_leads_24h}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.uncalled_24h', '>24h uncalled')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'ticket' ? '' : 'ticket')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'ticket'
                ? 'border-rose-400 bg-rose-500/10 ring-2 ring-rose-500/30'
                : radar.unresolved_tickets > 0
                ? 'border-rose-500/30 hover:border-rose-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.unresolved_tickets > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.open_tickets', 'Open Tickets')}</span>
              <MessageSquare className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.unresolved_tickets > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.unresolved_tickets}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.need_resolution', 'Need resolution')}</span>
          </button>

          <button
            onClick={() => setSearchQuery(searchQuery === 'pt' ? '' : 'pt')}
            className={`text-left bg-white dark:bg-ak-surface border p-3 rounded-2xl flex flex-col justify-between transition-all cursor-pointer ${
              searchQuery === 'pt'
                ? 'border-emerald-400 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                : radar.pending_pt_sessions > 0
                ? 'border-emerald-500/30 hover:border-emerald-500/50'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 opacity-80'
            }`}
          >
            <div className={`flex items-center justify-between ${radar.pending_pt_sessions > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-[13px] font-bold">{t('actionCenter.pending_pt', 'Pending PT')}</span>
              <UserCheck className="w-3.5 h-3.5" />
            </div>
            <div className={`mt-2 text-2xl font-extrabold ${radar.pending_pt_sessions > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
              {radar.pending_pt_sessions}
            </div>
            <span className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{t('actionCenter.unlogged_workouts', 'Unlogged workouts')}</span>
          </button>
        </div>
      )}

      {/* Control Bar: Category Chips, Status & Search */}
      <Card variant="surface" padding="md" className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <ChoiceChips
            value={categoryFilter}
            onChange={(v) => setCategoryFilter(v)}
            options={[
              { value: 'all', label: t('actionCenter.filter_all', 'All') },
              { value: 'fees', label: t('actionCenter.filter_fees', 'Fees') },
              { value: 'expiring', label: t('actionCenter.filter_expiring', 'Plans ending') },
              { value: 'absent', label: t('actionCenter.filter_absent', 'Absent') },
              { value: 'leads', label: t('actionCenter.filter_leads', 'Leads') },
            ]}
          />

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-ak-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('actionCenter.search_placeholder', 'Search action items or assignees...')}
              className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-ak-sunken border border-ak-line rounded-xl text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <ChoiceChips
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
            options={[
              { value: 'all', label: t('actionCenter.status_all', 'All') },
              { value: 'pending', label: t('actionCenter.status_pending', 'Pending') },
              { value: 'in_progress', label: t('actionCenter.status_in_progress', 'In Progress') },
              { value: 'resolved', label: t('actionCenter.status_resolved', 'Resolved') },
            ]}
          />
          <ChoiceChips
            value={severityFilter}
            onChange={(v) => setSeverityFilter(v)}
            options={[
              { value: 'all', label: t('actionCenter.severity_all', 'All') },
              { value: 'critical', label: t('actionCenter.severity_critical', 'Critical') },
              { value: 'warning', label: t('actionCenter.severity_warning', 'Warning') },
              { value: 'info', label: t('actionCenter.severity_info', 'Info') },
            ]}
          />
        </div>
      </Card>

      {/* Action Items List */}
      <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
        {loading ? (
          <div className="p-10 text-center ak-small text-ak-muted flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-ak-red" />
            <span>{t('actionCenter.scanning_registers', 'Scanning operational registers...')}</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center ak-small text-ak-muted flex flex-col items-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-ak-green" />
            <span className="ak-body font-semibold text-ak-ink">
              {t('actionCenter.all_in_order', 'All operations in order')}
            </span>
            <span>{t('actionCenter.no_items_match', 'No pending operational triage items match current criteria.')}</span>
          </div>
        ) : (
          filteredItems.map((item) => {
            const sevStatus: StatusKind =
              item.severity === 'critical' ? 'expired' : item.severity === 'warning' ? 'ending' : 'new';
            const stateStatus: StatusKind =
              item.status === 'resolved' ? 'paid' : item.status === 'in_progress' ? 'due' : 'frozen';

            return (
              <div key={item.id} className="p-4 hover:bg-ak-sunken transition-colors space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusPill status={sevStatus} dot label={item.severity} />
                      <StatusPill status={stateStatus} label={item.status.replace('_', ' ')} />
                      {item.due_date && (
                        <span className="ak-tiny text-ak-muted tabular-nums">{item.due_date}</span>
                      )}
                    </div>
                    <h4 className="ak-body font-semibold text-ak-ink">{item.title}</h4>
                    {item.description && <p className="ak-small text-ak-ink-2">{item.description}</p>}
                    {item.resolution_notes && (
                      <p className="ak-small text-ak-green">{item.resolution_notes}</p>
                    )}
                    <p className="ak-tiny text-ak-muted">
                      {item.assignee ? item.assignee.name : t('actionCenter.unassigned', 'Unassigned')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {item.status !== 'resolved' ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={outcomeLoadingId === item.id}
                          onClick={() => handleQuickOutcome(item.id, 'done')}
                        >
                          {t('actionCenter.quick_done', 'Done')}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={outcomeLoadingId === item.id}
                          onClick={() => handleQuickOutcome(item.id, 'later')}
                        >
                          {t('actionCenter.quick_later', 'Later')}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={outcomeLoadingId === item.id}
                          onClick={() => handleQuickOutcome(item.id, 'wrong_number')}
                        >
                          {t('actionCenter.quick_wrong_number', 'Wrong number')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setAssignModalItem(item);
                            setSelectedStaffId(item.assignee?.id || '');
                          }}
                        >
                          {t('actionCenter.btn_assign', 'Assign')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setResolveModalItem(item);
                            setResolutionNotes('');
                          }}
                        >
                          {t('actionCenter.btn_resolve', 'Resolve')}
                        </Button>
                      </>
                    ) : (
                      <StatusPill status="paid" label={t('actionCenter.btn_resolved', 'Resolved')} />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </Card>

      {/* Assign Modal */}
      {assignModalItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('actionCenter.assign_modal_title', 'Assign Staff Member')}</h3>
              <button
                onClick={() => setAssignModalItem(null)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300">
              {t('actionCenter.assign_modal_desc', 'Select who should take ownership of:')}{' '}
              <span className="font-semibold text-slate-900 dark:text-white">"{assignModalItem.title}"</span>
            </p>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{t('actionCenter.assign_select_staff', 'Select Staff')}</label>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">{t('actionCenter.assign_choose_placeholder', 'Choose Staff Member...')}</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedStaffId}
                  className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? t('actionCenter.assign_saving', 'Assigning...') : t('actionCenter.assign_btn_save', 'Save Assignment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve Modal */}
      {resolveModalItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('actionCenter.resolve_modal_title', 'Mark Action as Resolved')}</h3>
              <button
                onClick={() => setResolveModalItem(null)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300">
              {t('actionCenter.resolve_modal_desc', 'Confirm resolution for:')} <span className="font-semibold text-slate-900 dark:text-white">"{resolveModalItem.title}"</span>
            </p>

            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  {t('actionCenter.resolve_notes_label', 'Resolution Notes / Actions Taken')}
                </label>
                <textarea
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder={t('actionCenter.resolve_notes_placeholder', 'e.g. Called member; renewal fee collected via UPI.')}
                  required
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResolveModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !resolutionNotes}
                  className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? t('actionCenter.resolve_saving', 'Resolving...') : t('actionCenter.resolve_btn_confirm', 'Confirm Resolution')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Manual Action Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-[var(--ak-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('actionCenter.create_modal_title', 'Create New Operational Task')}</h3>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('actionCenter.create_type_label', 'Type')}</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="manual_task">{t('ui.general_operational_task', 'General Operational Task')}</option>
                    <option value="equipment_maintenance">{t('ui.equipment_maintenance', 'Equipment Maintenance')}</option>
                    <option value="member_followup">{t('ui.member_follow_up', 'Member Follow-up')}</option>
                    <option value="cleanliness_check">{t('ui.sanitation_cleanliness', 'Sanitation / Cleanliness')}</option>
                    <option value="inventory_audit">{t('ui.stock_audit', 'Stock Audit')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('actionCenter.create_severity_label', 'Severity')}</label>
                  <select
                    value={newSeverity}
                    onChange={(e) => setNewSeverity(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="critical">{t('actionCenter.severity_critical', 'Critical')}</option>
                    <option value="warning">{t('actionCenter.severity_warning', 'Warning')}</option>
                    <option value="info">{t('actionCenter.severity_info', 'Info')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('actionCenter.create_title_label', 'Title')}</label>
                <input
                  type="text"
                  required
                  placeholder={t('actionCenter.create_title_placeholder', 'e.g. Inspect Treadmill #3 motor noise')}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('actionCenter.create_desc_label', 'Description / Notes')}</label>
                <textarea
                  rows={2}
                  placeholder={t('actionCenter.create_desc_placeholder', 'Details and instructions for staff...')}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('actionCenter.create_assign_label', 'Assign To')}</label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">{t('actionCenter.unassigned', 'Unassigned')}</option>
                    {staffList.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">{t('common.date', 'Due Date')}</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newTitle}
                  className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? t('common.loading', 'Creating...') : t('actionCenter.create_btn_save', 'Create Task')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
