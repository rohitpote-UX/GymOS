import { useEffect } from 'react';
import api, { errorMessage } from '../../api/client';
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
} from './adminTypes';
import type { useAdminCore } from './useAdminCore';
import type { useRegisterForm } from './useRegisterForm';

/** Loading data for each tab (moved as-is). */
export function useAdminData(prev: ReturnType<typeof useAdminCore> & ReturnType<typeof useRegisterForm>) {
  const {
    activeTab,
    metrics,
    setMetrics,
    setRecentGyms,
    setRecentPayments,
    setExpiringSubs,
    setSuspendedAccounts,
    setRecentAdminActions,
    gyms,
    setGyms,
    plans,
    setPlans,
    setPaymentsList,
    tickets,
    setTickets,
    setAuditLogs,
    search,
    statusFilter,
    sortBy,
    sortDir,
    setLoading,
    selectedGymForDetails,
    setGymModuleToggles,
    showToast,
    regPlanId,
    setRegPlanId,
  } = prev;
  // -------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------
  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await api.get<{
        metrics: PlatformMetrics;
        recent_activity: {
          recent_gyms: RecentGymItem[];
          recent_payments: RecentPaymentItem[];
          expiring_subscriptions: ExpiringSubItem[];
          suspended_accounts: SuspendedGymItem[];
          recent_admin_actions: AuditRecord[];
        };
      }>('/admin/overview');

      setMetrics(res.data.metrics);
      setRecentGyms(res.data.recent_activity.recent_gyms || []);
      setRecentPayments(res.data.recent_activity.recent_payments || []);
      setExpiringSubs(res.data.recent_activity.expiring_subscriptions || []);
      setSuspendedAccounts(res.data.recent_activity.suspended_accounts || []);
      setRecentAdminActions(res.data.recent_activity.recent_admin_actions || []);
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchGyms = async () => {
    try {
      const params: Record<string, any> = {
        sort_by: sortBy,
        sort_dir: sortDir,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.status = statusFilter;

      const res = await api.get<{ data: GymRecord[] }>('/admin/gyms', { params });
      setGyms(res.data.data || []);
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  const fetchPlans = async () => {
    try {
      const res = await api.get<SaasPlanItem[]>('/admin/plans');
      setPlans(res.data || []);
      if (res.data && res.data.length > 0 && !regPlanId) {
        setRegPlanId(res.data[0].id);
      }
    } catch (err) {
      // ignore
    }
  };

  const fetchPayments = async () => {
    try {
      const res = await api.get<{ data: RecentPaymentItem[] }>('/admin/payments');
      setPaymentsList(res.data.data || []);
    } catch (err) {
      // ignore
    }
  };

  const fetchTickets = async () => {
    try {
      const res = await api.get<{ data: PlatformTicket[] }>('/admin/support-tickets');
      setTickets(res.data.data || []);
    } catch (err) {
      // ignore
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await api.get<{ data: AuditRecord[] }>('/admin/audit');
      setAuditLogs(res.data.data || []);
    } catch (err) {
      // ignore
    }
  };

  useEffect(() => {
    fetchOverview();
    fetchPlans();
  }, []);

  useEffect(() => {
    fetchGyms();
  }, [search, statusFilter, sortBy, sortDir]);

  useEffect(() => {
    if (activeTab === 'dashboard') fetchOverview();
    if (activeTab === 'gyms') fetchGyms();
    if (activeTab === 'plans') fetchPlans();
    if (activeTab === 'payments') fetchPayments();
    if (activeTab === 'tickets') fetchTickets();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  // When a gym is selected for details, sync its module toggles
  useEffect(() => {
    if (selectedGymForDetails) {
      const defaultModules = {
        module_ai_advisor: true,
        module_whatsapp: true,
        module_inventory_pos: true,
        module_member_portal: true,
        module_trainer_portal: true,
        module_crm_leads: true,
        ...(selectedGymForDetails.module_access || {}),
      };
      setGymModuleToggles(defaultModules);
    }
  }, [selectedGymForDetails]);

  return { fetchOverview, fetchGyms, fetchPlans, fetchPayments, fetchTickets, fetchAuditLogs };
}
