import { useCallback, useEffect, useState } from 'react';
import type React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../../api/client';
import { confirmSheet, toast } from '../../../components/feedback/feedbackStore';
import { resizeImageForUpload } from '../memberStatus';
import { makeClientUuid } from './useMembers';
import type { MemberDetail, MembershipPlan, ProfileTabKey } from '../types';

interface UseMemberDetailParams {
  plans: MembershipPlan[];
  onMemberMutated: (detail: MemberDetail) => void;
}

export function useMemberDetail({ plans, onMemberMutated }: UseMemberDetailParams) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: routeMemberId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const queryMemberId = searchParams.get('member');
  const activeMemberId = routeMemberId ? parseInt(routeMemberId, 10) : queryMemberId ? parseInt(queryMemberId, 10) : null;
  const isRouteMode = Boolean(routeMemberId);

  const [selectedMember, setSelectedMember] = useState<MemberDetail | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>('overview');
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);

  const [freezeModalOpen, setFreezeModalOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState(14);
  const [freezeReason, setFreezeReason] = useState('Medical leave / Traveling');

  const [extendModalOpen, setExtendModalOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(7);
  const [extendReason, setExtendReason] = useState('Goodwill extension');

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
  const [renewUuid, setRenewUuid] = useState<string>(makeClientUuid);
  const [dupSalePrompt, setDupSalePrompt] = useState<{ message: string; existingId?: number } | null>(null);

  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('upi');
  const [collectNotes, setCollectNotes] = useState('');
  const [collectingPayment, setCollectingPayment] = useState(false);

  const fetchDetail = useCallback(async (memberId: number, notifyParent = false): Promise<MemberDetail | null> => {
    try {
      setProfileLoading(true);
      const res = await api.get<MemberDetail>(`/members/${memberId}`);
      setSelectedMember(res.data);
      if (notifyParent) onMemberMutated(res.data);
      return res.data;
    } catch (err: any) {
      toast.error(errorMessage(err));
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, [onMemberMutated]);

  useEffect(() => {
    if (!activeMemberId || isNaN(activeMemberId)) {
      setSelectedMember(null);
      return;
    }
    setActiveTab('overview');
    void fetchDetail(activeMemberId, false);
  }, [activeMemberId, fetchDetail]);

  const openRenewModal = useCallback((targetMember?: MemberDetail | null) => {
    const m = targetMember ?? selectedMember;
    if (!m) return;
    const curPlanId = m.active_membership?.plan?.id || m.current_membership?.plan?.id || plans[0]?.id;
    const plan = plans.find((p) => p.id === curPlanId) || plans[0];
    setRenewPlanId(plan ? String(plan.id) : '');
    setRenewPaidAmount(plan ? String(plan.price) : '');
    setRenewDiscountAmount('0');
    setRenewDiscountReason('');
    setRenewPaymentDueDate('');
    setRenewPaymentMethod('upi');
    setRenewUuid(makeClientUuid());
    setDupSalePrompt(null);
    setRenewModalOpen(true);
  }, [plans, selectedMember]);

  useEffect(() => {
    if (!selectedMember || selectedMember.id !== activeMemberId) return;
    if (searchParams.get('action') === 'renew') {
      openRenewModal(selectedMember);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('action');
        return next;
      }, { replace: true });
    }
  }, [activeMemberId, openRenewModal, searchParams, selectedMember, setSearchParams]);

  const openMemberProfile = useCallback((memberId: number) => {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (isDesktop && !isRouteMode) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('member', String(memberId));
        return next;
      }, { replace: false });
    } else {
      navigate(`/members/${memberId}`);
    }
  }, [isRouteMode, navigate, setSearchParams]);

  const closeMemberProfile = useCallback(() => {
    if (isRouteMode) {
      navigate('/members');
    } else {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('member');
        next.delete('action');
        return next;
      }, { replace: false });
    }
  }, [isRouteMode, navigate, setSearchParams]);

  const handleFreezeMembership = async (membershipId: number) => {
    if (saving) return;
    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/freeze`, {
        freeze_days: freezeDays,
        reason: freezeReason,
      });
      setFreezeModalOpen(false);
      if (selectedMember) await fetchDetail(selectedMember.id, true);
      toast.success(t('members.frozen_ok'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleUnfreezeMembership = async (membershipId: number) => {
    const ok = await confirmSheet({
      title: t('members.unfreeze_confirm_title'),
      message: t('members.unfreeze_confirm_msg'),
      confirmText: t('members.unfreeze'),
    });
    if (!ok) return;
    try {
      await api.post(`/member-memberships/${membershipId}/unfreeze`);
      if (selectedMember) await fetchDetail(selectedMember.id, true);
      toast.success(t('members.unfrozen_ok'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    }
  };

  const handleExtendMembership = async (membershipId: number) => {
    if (saving) return;
    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/extend`, {
        days: extendDays,
        reason: extendReason,
      });
      setExtendModalOpen(false);
      if (selectedMember) await fetchDetail(selectedMember.id, true);
      toast.success(t('members.extended_ok'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelMembership = async (membershipId: number) => {
    if (saving) return;
    const ok = await confirmSheet({
      title: t('members.cancel_confirm_title'),
      message: t('members.cancel_confirm_msg'),
      confirmText: t('members.cancel_plan'),
      danger: true,
    });
    if (!ok) return;

    setSaving(true);
    try {
      await api.post(`/member-memberships/${membershipId}/cancel`, {
        reason: cancelReason,
        refund_amount: parseFloat(refundAmount) || 0,
        refund_payment_method: refundMode,
      });
      setCancelModalOpen(false);
      if (selectedMember) await fetchDetail(selectedMember.id, true);
      toast.success(t('members.cancelled_ok'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const submitRenew = async (force = false) => {
    if (!selectedMember || !renewPlanId || saving) return;
    setSaving(true);
    setDupSalePrompt(null);
    try {
      await api.post('/member-memberships/renew', {
        client_uuid: renewUuid,
        member_id: selectedMember.id,
        membership_plan_id: parseInt(renewPlanId, 10),
        paid_amount: parseFloat(renewPaidAmount || '0'),
        discount_amount: parseFloat(renewDiscountAmount || '0'),
        discount_reason: renewDiscountReason || null,
        due_date: renewPaymentDueDate || null,
        payment_method: renewPaymentMethod,
        notes: 'Membership renewal',
        force,
      });
      setRenewModalOpen(false);
      await fetchDetail(selectedMember.id, true);
      toast.success(t('members.renewed_ok'));
    } catch (err: any) {
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.code === 'possible_duplicate') {
        setDupSalePrompt({
          message: data.message || t('members.dup_sale_title'),
          existingId: data.existing_membership_id,
        });
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRenewMembership = (e: React.FormEvent) => {
    e.preventDefault();
    void submitRenew(false);
  };

  const handleCollectMemberPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !collectAmount || collectingPayment) return;
    setCollectingPayment(true);
    try {
      const invs = selectedMember.invoices || [];
      const pendingInvoice = invs.find((i) => Number(i.balance_due) > 0);
      if (pendingInvoice) {
        await api.post(`/pending-payments/${pendingInvoice.id}/collect`, {
          amount: parseFloat(collectAmount),
          payment_method: collectMethod,
          notes: collectNotes || 'Installment collection',
        });
      } else {
        await api.post('/payments', {
          member_id: selectedMember.id,
          amount: parseFloat(collectAmount),
          payment_method: collectMethod,
          type: 'membership_due',
          notes: collectNotes || 'Installment collection',
        });
      }
      setCollectModalOpen(false);
      setCollectAmount('');
      setCollectNotes('');
      await fetchDetail(selectedMember.id, true);
      toast.success(t('members.collected_ok'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setCollectingPayment(false);
    }
  };

  const handleUploadPhoto = async (file: File) => {
    if (!selectedMember || photoUploading) return;
    setPhotoUploading(true);
    try {
      const { blob, filename } = await resizeImageForUpload(file);
      const fd = new FormData();
      fd.append('image', blob, filename);
      await api.post(`/members/${selectedMember.id}/photo`, fd, {
        headers: { 'Content-Type': undefined },
      });
      await fetchDetail(selectedMember.id, true);
      toast.success(t('members.photo_updated'));
    } catch (err: any) {
      toast.error(errorMessage(err));
    } finally {
      setPhotoUploading(false);
    }
  };

  return {
    activeMemberId, isRouteMode, selectedMember, profileLoading, activeTab, setActiveTab,
    saving, photoUploading, openMemberProfile, closeMemberProfile, fetchDetail,
    freezeModalOpen, setFreezeModalOpen, freezeDays, setFreezeDays, freezeReason, setFreezeReason,
    handleFreezeMembership, handleUnfreezeMembership,
    extendModalOpen, setExtendModalOpen, extendDays, setExtendDays, extendReason, setExtendReason,
    handleExtendMembership, cancelModalOpen, setCancelModalOpen, cancelReason, setCancelReason,
    refundAmount, setRefundAmount, refundMode, setRefundMode, handleCancelMembership,
    renewModalOpen, setRenewModalOpen, renewPlanId, setRenewPlanId, renewPaidAmount, setRenewPaidAmount,
    renewDiscountAmount, setRenewDiscountAmount, renewDiscountReason, setRenewDiscountReason,
    renewPaymentDueDate, setRenewPaymentDueDate, renewPaymentMethod, setRenewPaymentMethod,
    dupSalePrompt, openRenewModal, handleRenewMembership, submitRenew,
    collectModalOpen, setCollectModalOpen, collectAmount, setCollectAmount, collectMethod, setCollectMethod,
    collectNotes, setCollectNotes, collectingPayment, handleCollectMemberPayment,
    handleUploadPhoto,
  };
}
