import React from 'react';
import api, { errorMessage } from '../../api/client';
import type { GymRecord } from './adminTypes';
import type { useAdminCore } from './useAdminCore';
import type { useRegisterForm } from './useRegisterForm';
import type { useAdminData } from './useAdminData';

/** Impersonate, suspend, activate, extend, reset password, modules; badge helpers (moved as-is). */
export function useGymActions(
  prev: ReturnType<typeof useAdminCore> & ReturnType<typeof useRegisterForm> & ReturnType<typeof useAdminData>,
) {
  const {
    impersonate,
    gyms,
    setIsSubmitting,
    selectedGymForDetails,
    setSelectedGymForDetails,
    resetPasswordModal,
    setTempPasswordResult,
    customPassword,
    setExtendDaysModal,
    gymModuleToggles,
    setSavingModules,
    showToast,
    askConfirm,
    fetchOverview,
    fetchGyms,
  } = prev;
  // -------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------
  const handleImpersonate = async (gym: { id: number; name: string }) => {
    try {
      showToast(`Initiating instant login into tenant '${gym.name}'...`, 'info');
      await impersonate(gym.id);
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  const handleSuspend = async (gym: { id: number; name: string }) => {
    if (!(await askConfirm(`Are you sure you want to suspend access for '${gym.name}'?`))) return;
    try {
      await api.post(`/admin/gyms/${gym.id}/suspend`);
      showToast(`Gym '${gym.name}' has been suspended.`, 'info');
      fetchOverview();
      fetchGyms();
      if (selectedGymForDetails?.id === gym.id) {
        setSelectedGymForDetails((prev) => (prev ? { ...prev, status: 'suspended' } : null));
      }
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  const handleActivate = async (gym: { id: number; name: string }) => {
    try {
      await api.post(`/admin/gyms/${gym.id}/activate`);
      showToast(`Gym '${gym.name}' has been activated!`, 'success');
      fetchOverview();
      fetchGyms();
      if (selectedGymForDetails?.id === gym.id) {
        setSelectedGymForDetails((prev) => (prev ? { ...prev, status: 'active' } : null));
      }
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  const handleExtend = async (gym: { id: number; name: string }, days = 30) => {
    try {
      await api.post(`/admin/gyms/${gym.id}/extend-subscription`, { days });
      showToast(`Subscription for '${gym.name}' extended by +${days} days.`, 'success');
      setExtendDaysModal(null);
      fetchOverview();
      fetchGyms();
      if (selectedGymForDetails?.id === gym.id) {
        const updated = await api.get<{ gym: GymRecord }>(`/admin/gyms/${gym.id}`);
        setSelectedGymForDetails(updated.data.gym);
      }
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordModal) return;

    try {
      setIsSubmitting(true);
      const res = await api.post(`/admin/gyms/${resetPasswordModal.id}/reset-owner-password`, {
        password: customPassword || undefined,
      });

      setTempPasswordResult(res.data.temporary_password);
      showToast(`Password successfully reset for ${res.data.owner_email}!`, 'success');
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveModules = async () => {
    if (!selectedGymForDetails) return;
    try {
      setSavingModules(true);
      await api.put(`/admin/gyms/${selectedGymForDetails.id}/modules`, {
        modules: gymModuleToggles,
      });
      showToast('Module entitlements successfully updated for this gym!', 'success');
      fetchGyms();
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setSavingModules(false);
    }
  };

  // Helper for status badge style
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-ak-green animate-pulse"></span>
            Active
          </span>
        );
      case 'suspended':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-500 border border-rose-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            Suspended
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Expired
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
            Pending
          </span>
        );
      case 'trial':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
            Trial
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  // Helper for Days Remaining calculation
  const getDaysRemaining = (expiryDate?: string) => {
    if (!expiryDate) return { text: 'Lifetime / Uncapped', isExpired: false, days: 999 };
    const diffMs = new Date(expiryDate).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (days < 0) {
      return { text: `Expired ${Math.abs(days)}d ago`, isExpired: true, days };
    }
    if (days === 0) {
      return { text: 'Expires Today', isExpired: false, days: 0 };
    }
    return { text: `${days} days left`, isExpired: false, days };
  };

  return {
    handleImpersonate,
    handleSuspend,
    handleActivate,
    handleExtend,
    handleResetPasswordSubmit,
    handleSaveModules,
    getStatusBadge,
    getDaysRemaining,
  };
}
