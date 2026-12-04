import { useState } from 'react';
import type React from 'react';
import api, { errorMessage } from '../../../api/client';
import type { DrawerTab, MemberDetail, MembershipPlan } from '../types';

interface UseMemberDetailParams {
  plans: MembershipPlan[];
  fetchMembers: () => Promise<void>;
  showSuccess: (msg: string) => void;
}

export function useMemberDetail({ plans, fetchMembers, showSuccess }: UseMemberDetailParams) {
  const [selectedMember, setSelectedMember] = useState<MemberDetail | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('profile');
  const [saving, setSaving] = useState(false);

  const [freezeModalOpen, setFreezeModalOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState(14);
  const [freezeReason, setFreezeReason] = useState('Medical leave / Traveling');

  const [extendModalOpen, setExtendModalOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(7);
  const [extendReason, setExtendReason] = useState('Goodwill promotion');

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Relocation');
  const [refundAmount, setRefundAmount] = useState('0');
  const [refundMode, setRefundMode] = useState('cash');

  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [renewPlanId, setRenewPlanId] = useState('');
  const [renewPaidAmount, setRenewPaidAmount] = useState('');
  const [renewDiscountAmount, setRenewDiscountAmount] = useState('0');
  const [renewDiscountReason, setRenewDiscountReason] = useState('');
  const [renewPaymentDueDate, setRenewPaymentDueDate] = useState('');
  const [renewPaymentMethod, setRenewPaymentMethod] = useState('upi');
  const [renewNotes, setRenewNotes] = useState('Membership renewal');

  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('upi');
  const [collectNotes, setCollectNotes] = useState('');
  const [collectingPayment, setCollectingPayment] = useState(false);

  const openMemberDetail = async (memberId: number) => {
    try {
      setDrawerLoading(true);
      setSelectedMember(null);
      setDrawerTab('profile');
      const res = await api.get(`/members/${memberId}`);
      setSelectedMember(res.data);
    } catch (err: any) {
      alert('Failed to load member detail: ' + errorMessage(err));
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleFreezeMembership = async (membershipId: number) => {
    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/freeze`, {
        freeze_days: freezeDays,
        reason: freezeReason,
      });
      setFreezeModalOpen(false);
      if (selectedMember) openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess('Membership frozen successfully.');
    } catch (err: any) {
      alert(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleUnfreezeMembership = async (membershipId: number) => {
    if (!confirm('Unfreeze membership now? Expiry date will be extended by frozen duration.')) return;
    try {
      await api.post(`/member-memberships/${membershipId}/unfreeze`);
      if (selectedMember) openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess('Membership unfreezed successfully.');
    } catch (err: any) {
      alert(errorMessage(err));
    }
  };

  const handleExtendMembership = async (membershipId: number) => {
    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/extend`, {
        days: extendDays,
        reason: extendReason,
      });
      setExtendModalOpen(false);
      if (selectedMember) openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess(`Membership extended by ${extendDays} days.`);
    } catch (err: any) {
      alert(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelMembership = async (membershipId: number) => {
    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/cancel`, {
        reason: cancelReason,
        refund_amount: parseFloat(refundAmount) || 0,
        refund_payment_method: refundMode,
      });
      setCancelModalOpen(false);
      if (selectedMember) openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess('Membership cancelled successfully.');
    } catch (err: any) {
      alert(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openRenewModal = () => {
    if (!selectedMember) return;
    const currentPlanId = selectedMember.active_membership?.plan?.id || plans[0]?.id;
    const plan = plans.find((p) => p.id === currentPlanId) || plans[0];
    setRenewPlanId(plan ? plan.id.toString() : '');
    setRenewPaidAmount(plan ? plan.price.toString() : '');
    setRenewDiscountAmount('0');
    setRenewPaymentMethod('upi');
    setRenewNotes('Membership renewal');
    setRenewModalOpen(true);
  };

  const handleRenewMembership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !renewPlanId) return;
    setSaving(true);
    try {
      await api.post('/member-memberships/renew', {
        member_id: selectedMember.id,
        membership_plan_id: parseInt(renewPlanId, 10),
        paid_amount: parseFloat(renewPaidAmount || '0'),
        discount_amount: parseFloat(renewDiscountAmount || '0'),
        discount_reason: renewDiscountReason || null,
        payment_due_date: renewPaymentDueDate || null,
        payment_method: renewPaymentMethod,
        notes: renewNotes,
      });
      setRenewModalOpen(false);
      openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess('Membership renewed successfully! Financial ledger and expiry updated.');
    } catch (err: any) {
      alert(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCollectMemberPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !collectAmount) return;
    setCollectingPayment(true);
    try {
      const invs = (selectedMember as any).invoices || [];
      const pendingInvoice = invs.find((i: any) => Number(i.balance_due) > 0);
      if (pendingInvoice) {
        await api.post(`/pending-payments/${pendingInvoice.id}/collect`, {
          amount: parseFloat(collectAmount),
          payment_method: collectMethod,
          notes: collectNotes || 'Drawer installment collection',
        });
      } else {
        await api.post('/payments', {
          member_id: selectedMember.id,
          amount: parseFloat(collectAmount),
          payment_method: collectMethod,
          type: 'membership_due',
          notes: collectNotes || 'Drawer installment collection',
        });
      }
      setCollectModalOpen(false);
      setCollectAmount('');
      setCollectNotes('');
      openMemberDetail(selectedMember.id);
      fetchMembers();
      showSuccess('Payment installment collected successfully!');
    } catch (err: any) {
      alert(errorMessage(err));
    } finally {
      setCollectingPayment(false);
    }
  };

  return {
    selectedMember,
    setSelectedMember,
    drawerLoading,
    drawerTab,
    setDrawerTab,
    saving,
    openMemberDetail,
    freezeModalOpen,
    setFreezeModalOpen,
    freezeDays,
    setFreezeDays,
    freezeReason,
    setFreezeReason,
    handleFreezeMembership,
    handleUnfreezeMembership,
    extendModalOpen,
    setExtendModalOpen,
    extendDays,
    setExtendDays,
    extendReason,
    setExtendReason,
    handleExtendMembership,
    cancelModalOpen,
    setCancelModalOpen,
    cancelReason,
    setCancelReason,
    refundAmount,
    setRefundAmount,
    refundMode,
    setRefundMode,
    handleCancelMembership,
    renewModalOpen,
    setRenewModalOpen,
    renewPlanId,
    setRenewPlanId,
    renewPaidAmount,
    setRenewPaidAmount,
    renewDiscountAmount,
    setRenewDiscountAmount,
    renewDiscountReason,
    setRenewDiscountReason,
    renewPaymentDueDate,
    setRenewPaymentDueDate,
    renewPaymentMethod,
    setRenewPaymentMethod,
    openRenewModal,
    handleRenewMembership,
    collectModalOpen,
    setCollectModalOpen,
    collectAmount,
    setCollectAmount,
    collectMethod,
    setCollectMethod,
    collectNotes,
    setCollectNotes,
    collectingPayment,
    handleCollectMemberPayment,
  };
}
