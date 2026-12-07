import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Filter, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import type {
  PlatformMetrics,
  RecentGymItem,
  RecentPaymentItem,
  ExpiringSubItem,
  SuspendedGymItem,
  AuditRecord,
  GymRecord,
  SaasPlanItem,
  PlatformTicket,
  AdminTabType,
} from './adminTypes';

/** Tabs, lists, filters, modal state, toast and in-app confirm (moved as-is from AdminDashboard). */
export function useAdminCore(initialTab: AdminTabType = 'dashboard') {
  const { t, i18n } = useTranslation();
  const { user, impersonate, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Navigation Tabs: 'dashboard' | 'gyms' | 'exercise-library' | 'plans' | 'payments' | 'tickets' | 'audit'
  const [activeTab, setActiveTab] = useState<AdminTabType>(initialTab);

  // Core Data
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [recentGyms, setRecentGyms] = useState<RecentGymItem[]>([]);
  const [recentPayments, setRecentPayments] = useState<RecentPaymentItem[]>([]);
  const [expiringSubs, setExpiringSubs] = useState<ExpiringSubItem[]>([]);
  const [suspendedAccounts, setSuspendedAccounts] = useState<SuspendedGymItem[]>([]);
  const [recentAdminActions, setRecentAdminActions] = useState<AuditRecord[]>([]);

  // Directory Data
  const [gyms, setGyms] = useState<GymRecord[]>([]);
  const [plans, setPlans] = useState<SaasPlanItem[]>([]);
  const [paymentsList, setPaymentsList] = useState<RecentPaymentItem[]>([]);
  const [tickets, setTickets] = useState<PlatformTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRecord[]>([]);

  // Filter & Search Controls
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'expired' | 'pending' | 'trial'>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'subscription_expires_at' | 'name' | 'members_count'>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Loading & Alerts
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [selectedGymForDetails, setSelectedGymForDetails] = useState<GymRecord | null>(null);
  const [resetPasswordModal, setResetPasswordModal] = useState<GymRecord | null>(null);
  const [tempPasswordResult, setTempPasswordResult] = useState<string | null>(null);
  const [customPassword, setCustomPassword] = useState('');
  const [extendDaysModal, setExtendDaysModal] = useState<GymRecord | null>(null);
  const [customExtendDays, setCustomExtendDays] = useState(30);

  // Plan Edit/Create Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaasPlanItem | null>(null);
  const [planForm, setPlanForm] = useState({
    code: '',
    name: '',
    price: 999,
    interval: 'month',
    branch_limit: 1,
    member_limit: 250,
  });

  // Ticket Reply State
  const [selectedTicket, setSelectedTicket] = useState<PlatformTicket | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [ticketStatusUpdate, setTicketStatusUpdate] = useState('');

  // Module Entitlement Toggles for Gym Details Modal
  const [gymModuleToggles, setGymModuleToggles] = useState<Record<string, boolean>>({});
  const [savingModules, setSavingModules] = useState(false);

  // Toast Helper
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // In-app confirm (replaces window.confirm)
  const [confirmAsk, setConfirmAsk] = useState<{ text: string; resolve: (ok: boolean) => void } | null>(null);
  const askConfirm = (text: string) => new Promise<boolean>((resolve) => setConfirmAsk({ text, resolve }));
  return {
    t,
    i18n,
    user,
    impersonate,
    logout,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    metrics,
    setMetrics,
    recentGyms,
    setRecentGyms,
    recentPayments,
    setRecentPayments,
    expiringSubs,
    setExpiringSubs,
    suspendedAccounts,
    setSuspendedAccounts,
    recentAdminActions,
    setRecentAdminActions,
    gyms,
    setGyms,
    plans,
    setPlans,
    paymentsList,
    setPaymentsList,
    tickets,
    setTickets,
    auditLogs,
    setAuditLogs,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    sortDir,
    setSortDir,
    viewMode,
    setViewMode,
    loading,
    setLoading,
    toast,
    setToast,
    isSubmitting,
    setIsSubmitting,
    registerModalOpen,
    setRegisterModalOpen,
    selectedGymForDetails,
    setSelectedGymForDetails,
    resetPasswordModal,
    setResetPasswordModal,
    tempPasswordResult,
    setTempPasswordResult,
    customPassword,
    setCustomPassword,
    extendDaysModal,
    setExtendDaysModal,
    customExtendDays,
    setCustomExtendDays,
    planModalOpen,
    setPlanModalOpen,
    editingPlan,
    setEditingPlan,
    planForm,
    setPlanForm,
    selectedTicket,
    setSelectedTicket,
    replyMessage,
    setReplyMessage,
    ticketStatusUpdate,
    setTicketStatusUpdate,
    gymModuleToggles,
    setGymModuleToggles,
    savingModules,
    setSavingModules,
    showToast,
    confirmAsk,
    setConfirmAsk,
    askConfirm,
  };
}
