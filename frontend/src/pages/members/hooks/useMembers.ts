import { useEffect, useState } from 'react';
import type React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { normalizePhoneNumber, parseContactName } from '../../../lib/formatters';
import type { Member, MembershipPlan } from '../types';

export function useMembers() {
  const [searchParams] = useSearchParams();
  const { user, activeBranch, activeBranchId } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [trainers, setTrainers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [hasDueFilter, setHasDueFilter] = useState(searchParams.get('has_due') === '1');
  const [success, setSuccess] = useState<string | null>(null);

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 4000);
  };

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (hasDueFilter) params.append('has_due', '1');
      if (activeBranchId) params.append('branch_id', activeBranchId.toString());
      const res = await api.get<{ data: Member[] }>(`/members?${params.toString()}`);
      setMembers(res.data.data);
    } catch {
      // offline or error
    } finally {
      setLoading(false);
    }
  };

  const fetchPlansAndTrainers = async () => {
    try {
      const [resPlans, resTrainers] = await Promise.all([
        api.get<MembershipPlan[]>('/membership-plans?active=1'),
        api.get<any[]>('/trainers'),
      ]);
      setPlans(resPlans.data);
      setTrainers(resTrainers.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchMembers();
    fetchPlansAndTrainers();
  }, [activeBranchId, statusFilter, hasDueFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchMembers();
  };

  return {
    searchParams, user, activeBranch, activeBranchId, members, plans, trainers,
    loading, search, setSearch, statusFilter, setStatusFilter, hasDueFilter,
    setHasDueFilter, success, showSuccess, fetchMembers, handleSearchSubmit,
  };
}

interface UseAddMemberParams {
  activeBranchId: number | null;
  fetchMembers: () => Promise<void>;
  showSuccess: (msg: string) => void;
}

export function useAddMember({ activeBranchId, fetchMembers, showSuccess }: UseAddMemberParams) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('male');
  const [assignedTrainerId, setAssignedTrainerId] = useState('');
  const [planId, setPlanId] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [discountReason, setDiscountReason] = useState('');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [contactPickerNotice, setContactPickerNotice] = useState<string | null>(null);
  const [duplicateMember, setDuplicateMember] = useState<Member | null>(null);
  const [matchedLead, setMatchedLead] = useState<any | null>(null);
  const [multiPhoneModal, setMultiPhoneModal] = useState<{ name: string; numbers: string[] } | null>(null);

  const resetForm = () => {
    setFirstName(''); setLastName(''); setPhone(''); setEmail(''); setGender('male');
    setAssignedTrainerId(''); setPlanId(''); setPaidAmount(''); setDiscountAmount('0');
    setDiscountReason(''); setPaymentDueDate(''); setPaymentMethod('cash');
    setContactPickerNotice(null); setDuplicateMember(null); setMatchedLead(null); setMultiPhoneModal(null);
  };

  const lookupByPhone = async (cleanTel: string, allowNameFromLead: boolean, rawName?: string) => {
    try {
      const memberRes = await api.get<{ data: Member[] }>(`/members?search=${encodeURIComponent(cleanTel)}`);
      const existing = memberRes.data?.data?.find((m) => normalizePhoneNumber(m.phone) === cleanTel || m.phone === cleanTel);
      if (existing) { setDuplicateMember(existing); setMatchedLead(null); return; }
      setDuplicateMember(null);
    } catch { /* ignore */ }
    if (!allowNameFromLead) return;
    try {
      const leadRes = await api.get<{ data: any[] }>(`/leads?search=${encodeURIComponent(cleanTel)}`);
      if (leadRes.data?.data?.length) {
        const lead = leadRes.data.data[0];
        setMatchedLead(lead);
        if (!rawName && lead.name) {
          const { firstName: lf, lastName: ll } = parseContactName(lead.name);
          setFirstName(lf);
          if (ll) setLastName(ll);
        }
        if (lead.email && !email) setEmail(lead.email);
        if (lead.gender && (!gender || gender === 'male')) setGender(lead.gender);
      }
    } catch { /* ignore */ }
  };

  const applyContactDetails = async (rawName: string, rawTel: string) => {
    const cleanTel = normalizePhoneNumber(rawTel);
    if ((phone && normalizePhoneNumber(phone) !== cleanTel) || (firstName && rawName && !rawName.toLowerCase().includes(firstName.toLowerCase()))) {
      const confirmMsg = t('members.overwrite_confirm', {
        name: rawName || cleanTel,
        defaultValue: `Form already has member data. Replace with details from ${rawName || cleanTel}?`,
      });
      if (!window.confirm(confirmMsg)) return;
    }
    if (rawName) {
      const { firstName: fName, lastName: lName } = parseContactName(rawName);
      setFirstName(fName); setLastName(lName);
    }
    setPhone(cleanTel); setDuplicateMember(null); setMatchedLead(null);
    await lookupByPhone(cleanTel, true, rawName);
  };

  const handleChooseContact = async () => {
    setContactPickerNotice(null);
    const supported = typeof window !== 'undefined' && typeof navigator !== 'undefined' &&
      'contacts' in navigator && 'ContactsManager' in window && typeof (navigator as any).contacts?.select === 'function';
    if (!supported) {
      setContactPickerNotice(t('members.contact_unsupported', "Contact selection isn't supported on this device. Please enter the details manually."));
      return;
    }
    try {
      const contacts = await (navigator as any).contacts.select(['name', 'tel'], { multiple: false });
      if (!contacts || contacts.length === 0) return;
      const picked = contacts[0];
      const rawName = picked.name && picked.name[0] ? picked.name[0].trim() : '';
      const rawTels: string[] = (picked.tel || []).map((tel: string) => tel.trim()).filter(Boolean);
      if (rawTels.length === 0) {
        setContactPickerNotice(t('members.contact_no_phone', 'The selected contact does not have a phone number. Please enter mobile manually.'));
        if (rawName) {
          const { firstName: fName, lastName: lName } = parseContactName(rawName);
          if (fName && !firstName) setFirstName(fName);
          if (lName && !lastName) setLastName(lName);
        }
        return;
      }
      if (rawTels.length > 1) setMultiPhoneModal({ name: rawName, numbers: rawTels });
      else await applyContactDetails(rawName, rawTels[0]);
    } catch (err: any) {
      if (err.name === 'AbortError' || err.name === 'SecurityError') return;
      setContactPickerNotice(t('members.contact_unsupported', "Contact selection isn't supported on this device. Please enter the details manually."));
    }
  };

  const handlePhoneBlur = async () => {
    const cleanTel = normalizePhoneNumber(phone);
    if (cleanTel.length >= 10) await lookupByPhone(cleanTel, !firstName);
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (duplicateMember) {
      setError(t('members.duplicate_member_warning', {
        name: `${duplicateMember.first_name} ${duplicateMember.last_name || ''}`.trim(),
        code: duplicateMember.member_code,
        defaultValue: `A member with this mobile number already exists: ${duplicateMember.first_name} ${duplicateMember.last_name || ''} (${duplicateMember.member_code})`,
      }));
      return;
    }
    setSaving(true);
    try {
      const cleanPhone = normalizePhoneNumber(phone) || phone.trim();
      const payload: Record<string, unknown> = {
        first_name: firstName, last_name: lastName || null, phone: cleanPhone,
        email: email || null, gender,
        assigned_trainer_id: assignedTrainerId ? parseInt(assignedTrainerId, 10) : null,
        primary_branch_id: activeBranchId,
      };
      if (planId) {
        payload.membership_plan_id = parseInt(planId, 10);
        payload.paid_amount = parseFloat(paidAmount || '0');
        payload.discount_amount = parseFloat(discountAmount || '0');
        payload.discount_reason = discountReason || null;
        payload.payment_method = paymentMethod;
        if (paymentDueDate) payload.payment_due_date = paymentDueDate;
      }
      await api.post('/members', payload);
      setModalOpen(false); resetForm(); fetchMembers();
      showSuccess('Member registered successfully.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return {
    modalOpen, setModalOpen, showMoreOptions, setShowMoreOptions, saving, error,
    firstName, setFirstName, lastName, setLastName, phone, setPhone, email, setEmail,
    gender, setGender, assignedTrainerId, setAssignedTrainerId, planId, setPlanId,
    paidAmount, setPaidAmount, discountAmount, setDiscountAmount, discountReason, setDiscountReason,
    paymentDueDate, setPaymentDueDate, paymentMethod, setPaymentMethod,
    contactPickerNotice, setContactPickerNotice, duplicateMember, setDuplicateMember,
    matchedLead, setMatchedLead, multiPhoneModal, setMultiPhoneModal,
    resetForm, handleChooseContact, applyContactDetails, handlePhoneBlur, handleCreateMember,
  };
}

export type UseAddMemberReturn = ReturnType<typeof useAddMember>;
