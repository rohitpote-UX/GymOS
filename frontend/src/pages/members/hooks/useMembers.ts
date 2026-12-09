import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../../api/client';
import { confirmSheet, toast } from '../../../components/feedback/feedbackStore';
import { useAuth } from '../../../context/AuthContext';
import { normalizePhoneNumber, parseContactName } from '../../../lib/formatters';
import { hasMemberPermission } from '../memberStatus';
import type { DuplicatePhoneCandidate, MemberCounts, MemberDetail, MemberFilterKey, MemberListItem, MembershipPlan } from '../types';

const VALID_FILTERS = new Set<MemberFilterKey>(['all', 'due', 'ending', 'expired', 'absent', 'new', 'frozen']);

function parseFilterFromParams(params: URLSearchParams): MemberFilterKey {
  const f = (params.get('filter') || '').toLowerCase() as MemberFilterKey;
  if (VALID_FILTERS.has(f)) return f;
  if (params.get('has_due') === '1') return 'due';
  const st = (params.get('status') || '').toLowerCase();
  if (st === 'frozen' || st === 'expired') return st;
  return 'all';
}

export function makeClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useMembers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, activeBranch, activeBranchId } = useAuth();
  const canSeeTrainers = hasMemberPermission(user, 'trainers.view');

  const filter = parseFilterFromParams(searchParams);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');

  const [members, setMembers] = useState<MemberListItem[]>([]);
  const [countsReady, setCountsReady] = useState(false);
  const [counts, setCounts] = useState<MemberCounts>({ all: 0, due: 0, ending: 0, expired: 0, absent: 0, new: 0, frozen: 0 });
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [trainers, setTrainers] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (debouncedSearch) next.set('search', debouncedSearch); else next.delete('search');
      return next;
    }, { replace: true });
  }, [debouncedSearch, setSearchParams]);

  const setFilter = useCallback((nextFilter: MemberFilterKey) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('status'); next.delete('has_due');
      if (nextFilter === 'all') next.delete('filter'); else next.set('filter', nextFilter);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const clearFilters = useCallback(() => {
    setSearch(''); setDebouncedSearch('');
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('filter'); next.delete('status'); next.delete('has_due'); next.delete('search');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const refreshCounts = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (activeBranchId) params.set('branch_id', String(activeBranchId));
      const res = await api.get<MemberCounts>(`/members/counts?${params.toString()}`);
      setCounts(res.data);
      setCountsReady(true);
    } catch { /* ignore */ }
  }, [activeBranchId]);

  const fetchMembersPage = useCallback(async (pageNum: number, append: boolean) => {
    if (!append) abortRef.current?.abort();
    const controller = new AbortController();
    if (!append) abortRef.current = controller;
    try {
      if (append) setLoadingMore(true); else setLoading(true);
      const params = new URLSearchParams({ page: String(pageNum), per_page: '20' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filter !== 'all') params.set('filter', filter);
      if (activeBranchId) params.set('branch_id', String(activeBranchId));
      const res = await api.get<{ data: MemberListItem[]; current_page: number; last_page: number; total: number }>(`/members?${params.toString()}`, { signal: controller.signal });
      const rows = res.data.data || [];
      setMembers((prev) => {
        if (!append) return rows;
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...rows.filter((r) => !seen.has(r.id))];
      });
      setPage(res.data.current_page || pageNum);
      setTotal(res.data.total ?? rows.length);
      setHasMore((res.data.current_page || 1) < (res.data.last_page || 1));
    } catch (err: any) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
    } finally {
      // An older request that was cancelled must not end the newer one's loading state,
      // or the list shows "no members" while the newer request is still on its way.
      if (append) setLoadingMore(false);
      else if (abortRef.current === controller) setLoading(false);
    }
  }, [activeBranchId, debouncedSearch, filter]);

  useEffect(() => { void fetchMembersPage(1, false); }, [fetchMembersPage]);
  useEffect(() => { void refreshCounts(); }, [refreshCounts]);
  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<MembershipPlan[]>('/membership-plans?active=1').catch(() => ({ data: [] as MembershipPlan[] })),
      // Front desk has no trainers.view: skip the call instead of a 403 in the console.
      canSeeTrainers
        ? api.get<any[]>('/trainers').catch(() => ({ data: [] as any[] }))
        : Promise.resolve({ data: [] as any[] }),
    ]).then(([resPlans, resTrainers]) => {
      if (!active) return;
      setPlans(resPlans.data || []); setTrainers(resTrainers.data || []);
    });
    return () => { active = false; };
  }, [activeBranchId, canSeeTrainers]);

  const loadMore = useCallback(() => { if (!loading && !loadingMore && hasMore) void fetchMembersPage(page + 1, true); }, [fetchMembersPage, hasMore, loading, loadingMore, page]);
  const handleSearchSubmit = useCallback((e?: React.FormEvent) => { e?.preventDefault(); setDebouncedSearch(search.trim()); }, [search]);

  const patchMemberInList = useCallback((detail: MemberDetail) => {
    const active = detail.current_membership || detail.active_membership;
    const due = Number(detail.due_breakdown?.total ?? detail.outstanding_balance ?? 0);
    setMembers((prev) => prev.map((row) => {
      if (row.id !== detail.id) return row;
      return {
        ...row,
        name: `${detail.first_name} ${detail.last_name || ''}`.trim(),
        first_name: detail.first_name,
        last_name: detail.last_name,
        phone: detail.phone,
        photo_url: detail.photo_url ?? row.photo_url,
        status: detail.status,
        plan_name: active?.plan?.name ?? row.plan_name,
        plan_start_date: active?.start_date ?? row.plan_start_date,
        plan_end_date: active?.end_date ?? row.plan_end_date,
        days_left: detail.days_left ?? row.days_left,
        valid_today: detail.valid_today ?? row.valid_today,
        due,
        outstanding_balance: due,
      };
    }));
    void refreshCounts();
  }, [refreshCounts]);

  return {
    user, activeBranch, activeBranchId, members, counts, countsReady, plans, trainers,
    loading, loadingMore, hasMore, total, search, setSearch, filter, setFilter,
    clearFilters, loadMore, refreshList: () => fetchMembersPage(1, false),
    refreshCounts, patchMemberInList, handleSearchSubmit,
  };
}

interface UseAddMemberParams {
  activeBranchId: number | null;
  onMemberCreated: () => Promise<void>;
}

export function useAddMember({ activeBranchId, onMemberCreated }: UseAddMemberParams) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clientUuid, setClientUuid] = useState<string>(makeClientUuid);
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
  const [duplicateMember, setDuplicateMember] = useState<DuplicatePhoneCandidate | null>(null);
  const [matchedLead, setMatchedLead] = useState<any | null>(null);
  const [multiPhoneModal, setMultiPhoneModal] = useState<{ name: string; numbers: string[] } | null>(null);

  const resetForm = useCallback(() => {
    setClientUuid(makeClientUuid());
    setFirstName(''); setLastName(''); setPhone(''); setEmail(''); setGender('male');
    setAssignedTrainerId(''); setPlanId(''); setPaidAmount(''); setDiscountAmount('0');
    setDiscountReason(''); setPaymentDueDate(''); setPaymentMethod('cash');
    setContactPickerNotice(null); setDuplicateMember(null); setMatchedLead(null);
    setMultiPhoneModal(null); setError(null);
  }, []);

  const openAddSheet = useCallback(() => { resetForm(); setModalOpen(true); }, [resetForm]);

  const lookupByPhone = async (cleanTel: string, allowNameFromLead: boolean, rawName?: string) => {
    try {
      const memberRes = await api.get<{ data: MemberListItem[] }>(`/members?search=${encodeURIComponent(cleanTel)}`);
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
      const ok = await confirmSheet({
        title: t('members.choose_contact'),
        message: t('members.overwrite_confirm', { name: rawName || cleanTel }),
        confirmText: t('common.confirm', 'Confirm'),
      });
      if (!ok) return;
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
      setContactPickerNotice(t('members.contact_unsupported'));
      return;
    }
    try {
      const contacts = await (navigator as any).contacts.select(['name', 'tel'], { multiple: false });
      if (!contacts?.length) return;
      const picked = contacts[0];
      const rawName = picked.name?.[0]?.trim() || '';
      const rawTels: string[] = (picked.tel || []).map((tel: string) => tel.trim()).filter(Boolean);
      if (!rawTels.length) {
        setContactPickerNotice(t('members.contact_no_phone'));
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
      if (err?.name === 'AbortError' || err?.name === 'SecurityError') return;
      setContactPickerNotice(t('members.contact_unsupported'));
    }
  };

  const handlePhoneBlur = async () => {
    const cleanTel = normalizePhoneNumber(phone);
    if (cleanTel.length >= 10) await lookupByPhone(cleanTel, !firstName);
  };

  const submitMember = async (allowDuplicatePhone = false) => {
    if (saving) return;
    setError(null); setSaving(true);
    try {
      const cleanPhone = normalizePhoneNumber(phone) || phone.trim();
      const payload: Record<string, unknown> = {
        client_uuid: clientUuid, first_name: firstName, last_name: lastName || null,
        phone: cleanPhone, email: email || null, gender,
        assigned_trainer_id: assignedTrainerId ? parseInt(assignedTrainerId, 10) : null,
        primary_branch_id: activeBranchId, allow_duplicate_phone: allowDuplicatePhone,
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
      setModalOpen(false); resetForm(); await onMemberCreated();
      toast.success(t('members.registered_ok'));
    } catch (err: any) {
      const data = err?.response?.data;
      if (err?.response?.status === 422 && data?.code === 'duplicate_phone' && data?.existing_member) {
        setDuplicateMember(data.existing_member); setError(null);
      } else { setError(errorMessage(err)); }
    } finally { setSaving(false); }
  };

  const handleCreateMember = (e: React.FormEvent) => { e.preventDefault(); void submitMember(false); };

  return {
    modalOpen, setModalOpen, openAddSheet, showMoreOptions, setShowMoreOptions, saving, error,
    firstName, setFirstName, lastName, setLastName, phone, setPhone, email, setEmail,
    gender, setGender, assignedTrainerId, setAssignedTrainerId, planId, setPlanId,
    paidAmount, setPaidAmount, discountAmount, setDiscountAmount, discountReason, setDiscountReason,
    paymentDueDate, setPaymentDueDate, paymentMethod, setPaymentMethod,
    contactPickerNotice, setContactPickerNotice, duplicateMember, setDuplicateMember,
    matchedLead, setMatchedLead, multiPhoneModal, setMultiPhoneModal,
    resetForm, handleChooseContact, applyContactDetails, handlePhoneBlur, handleCreateMember, submitMember,
  };
}

export type UseAddMemberReturn = ReturnType<typeof useAddMember>;
