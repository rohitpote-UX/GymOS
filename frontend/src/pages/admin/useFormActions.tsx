import React from 'react';
import api, { errorMessage } from '../../api/client';
import type { useAdminCore } from './useAdminCore';
import type { useRegisterForm } from './useRegisterForm';
import type { useAdminData } from './useAdminData';
import type { useGymActions } from './useGymActions';

/** Register gym, save/delete plans, reply to tickets (moved as-is). */
export function useFormActions(
  prev: ReturnType<typeof useAdminCore> &
    ReturnType<typeof useRegisterForm> &
    ReturnType<typeof useAdminData> &
    ReturnType<typeof useGymActions>,
) {
  const {
    setActiveTab,
    gyms,
    plans,
    tickets,
    setIsSubmitting,
    setRegisterModalOpen,
    setPlanModalOpen,
    editingPlan,
    setEditingPlan,
    planForm,
    selectedTicket,
    setSelectedTicket,
    replyMessage,
    setReplyMessage,
    ticketStatusUpdate,
    showToast,
    askConfirm,
    regName,
    setRegName,
    regNameMr,
    setRegNameMr,
    regNameHi,
    setRegNameHi,
    regShortName,
    setRegShortName,
    regSlug,
    setRegSlug,
    setSlugManualOverride,
    slugAvailable,
    regLogoBase64,
    setRegLogoBase64,
    regPhone,
    setRegPhone,
    regEmail,
    setRegEmail,
    regAddress,
    setRegAddress,
    regLanguage,
    regOwnerName,
    setRegOwnerName,
    regOwnerMobile,
    setRegOwnerMobile,
    regOwnerEmail,
    setRegOwnerEmail,
    regOwnerPassword,
    regOwnerConfirmPassword,
    regPlanId,
    regPaymentOption,
    regPaymentReference,
    setRegPaymentReference,
    regPaymentMethod,
    regDurationMonths,
    fetchOverview,
    fetchGyms,
    fetchPlans,
    fetchTickets,
  } = prev;
  // Submit New Gym Registration Form (3-Section Workflow)
  const handleRegisterGym = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!regName.trim()) {
      showToast('Gym Name (English) is required.', 'error');
      return;
    }

    if (slugAvailable === false) {
      showToast('The requested URL slug is already taken. Please choose another or click the suggestion.', 'error');
      return;
    }

    if (!regPhone.trim()) {
      showToast('Primary contact phone is required.', 'error');
      return;
    }

    if (!regOwnerName.trim() || !regOwnerEmail.trim() || !regOwnerMobile.trim()) {
      showToast('Owner full name, email and mobile number are required.', 'error');
      return;
    }

    if (regOwnerPassword !== regOwnerConfirmPassword) {
      showToast('Passwords do not match. Please verify.', 'error');
      return;
    }

    if (!regPlanId) {
      showToast('Please select a SaaS subscription plan.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: Record<string, any> = {
        name: regName.trim(),
        name_mr: regNameMr.trim() || null,
        name_hi: regNameHi.trim() || null,
        short_name: regShortName.trim() || null,
        slug: regSlug.trim(),
        logo_base64: regLogoBase64 || null,
        phone: regPhone.trim(),
        email: regEmail.trim() || null,
        address: regAddress.trim() || null,
        default_language: regLanguage,
        owner_name: regOwnerName.trim(),
        owner_phone: regOwnerMobile.trim(),
        owner_email: regOwnerEmail.trim(),
        owner_password: regOwnerPassword,
        saas_plan_id: regPlanId,
        payment_option: regPaymentOption,
        duration_months: regDurationMonths,
      };

      if (regPaymentOption === 'paid') {
        payload.payment_reference = regPaymentReference.trim() || `MANUAL-${Date.now().toString(36).toUpperCase()}`;
        payload.payment_method = regPaymentMethod;
      }

      const res = await api.post('/admin/gyms', payload);

      showToast(`Gym '${res.data.gym?.name}' successfully registered and activated!`, 'success');
      setRegisterModalOpen(false);

      // Reset form
      setRegName('');
      setRegNameMr('');
      setRegNameHi('');
      setRegShortName('');
      setRegSlug('');
      setSlugManualOverride(false);
      setRegLogoBase64(null);
      setRegPhone('');
      setRegEmail('');
      setRegAddress('');
      setRegOwnerName('');
      setRegOwnerMobile('');
      setRegOwnerEmail('');
      setRegPaymentReference('');

      fetchOverview();
      fetchGyms();
      setActiveTab('gyms');
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Plan Management Handlers
  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      if (editingPlan) {
        await api.put(`/admin/plans/${editingPlan.id}`, planForm);
        showToast(`Plan '${planForm.name}' updated successfully!`, 'success');
      } else {
        await api.post('/admin/plans', planForm);
        showToast(`New plan '${planForm.name}' created!`, 'success');
      }
      setPlanModalOpen(false);
      setEditingPlan(null);
      fetchPlans();
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePlan = async (id: number) => {
    if (!(await askConfirm('Are you sure you want to delete this subscription plan?'))) return;
    try {
      await api.delete(`/admin/plans/${id}`);
      showToast('Plan deleted successfully.', 'info');
      fetchPlans();
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  };

  // Ticket Reply Handler
  const handleTicketReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;

    try {
      setIsSubmitting(true);
      const res = await api.post(`/admin/support-tickets/${selectedTicket.id}/reply`, {
        message: replyMessage,
        status: ticketStatusUpdate || undefined,
      });

      setSelectedTicket(res.data.ticket || null);
      setReplyMessage('');
      showToast('Official response dispatched to gym owner.', 'success');
      fetchTickets();
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return { handleRegisterGym, handleSavePlan, handleDeletePlan, handleTicketReply };
}
