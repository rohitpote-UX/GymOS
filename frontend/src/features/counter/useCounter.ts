import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import api, { errorMessage, isNetworkError } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { useAuth } from '../../context/AuthContext';
import { generateUuid, submitWithOutbox } from '../../lib/outbox';
import { money } from '../../lib/formatters';
import type {
  CounterActionKind,
  CounterInvoice,
  CounterMemberDetail,
  CounterMemberSummary,
  CounterPlan,
  CounterQueryMode,
  CounterReceiptResult,
  CounterSelection,
  CounterStep,
  PaymentMode,
} from './types';

interface SavedDraft {
  querySig: string;
  step: CounterStep;
  memberId: number | null;
  action: CounterSelection | null;
  amount: string;
  discountAmount: string;
  discountReason: string;
  dueDate: string;
  paymentMode: PaymentMode;
  utrLast4: string;
  clientUuid: string;
}

interface RecentMemberChip {
  id: number;
  name: string;
  member_code: string;
}

export interface DuplicateSalePrompt {
  message: string;
  memberId: number;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function todayIso(): string {
  return addDaysIso(0);
}

export function useCounter() {
  const { t, i18n } = useTranslation();
  const { user, activeBranchId } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const lang = i18n.language;

  const userId = user?.id ?? 0;
  const draftStorageKey = userId ? `counter:${userId}` : null;
  const recentStorageKey = userId ? `counter_recent:${userId}:${todayIso()}` : null;

  const queryMemberId = searchParams.get('member_id');
  const queryInvoiceId = searchParams.get('invoice_id');
  const queryPlanId = searchParams.get('plan_id');
  const queryMode = (searchParams.get('mode') || 'any') as CounterQueryMode;
  const querySig = searchParams.toString();

  const readDraft = (): SavedDraft | null => {
    if (!draftStorageKey) return null;
    try {
      const raw = sessionStorage.getItem(draftStorageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SavedDraft;
      if (parsed.querySig !== querySig || parsed.step === 'success') return null;
      return parsed;
    } catch {
      return null;
    }
  };

  const initialDraft = useMemo(readDraft, [draftStorageKey, querySig]);

  const [step, setStep] = useState<CounterStep>(() => {
    if (initialDraft) return initialDraft.step;
    if (queryInvoiceId || (queryMemberId && queryPlanId)) return 'pay';
    if (queryMemberId) return 'what';
    return 'who';
  });

  const [memberId, setMemberId] = useState<number | null>(() => {
    if (initialDraft?.memberId) return initialDraft.memberId;
    return queryMemberId ? parseInt(queryMemberId, 10) || null : null;
  });

  const [member, setMember] = useState<CounterMemberDetail | null>(null);
  const [plans, setPlans] = useState<CounterPlan[]>([]);
  const [loadingContext, setLoadingContext] = useState(Boolean(queryMemberId || queryInvoiceId));
  const [action, setAction] = useState<CounterSelection | null>(() => initialDraft?.action ?? null);

  const [amount, setAmount] = useState(() => initialDraft?.amount ?? '');
  const [discountAmount, setDiscountAmount] = useState(() => initialDraft?.discountAmount ?? '');
  const [discountReason, setDiscountReason] = useState(() => initialDraft?.discountReason ?? '');
  const [dueDate, setDueDate] = useState(() => initialDraft?.dueDate ?? addDaysIso(7));
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(() => initialDraft?.paymentMode ?? 'cash');
  const [utrLast4, setUtrLast4] = useState(() => initialDraft?.utrLast4 ?? '');
  const [clientUuid, setClientUuid] = useState(() => initialDraft?.clientUuid || generateUuid());

  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [dupSale, setDupSale] = useState<DuplicateSalePrompt | null>(null);
  // "Sell again" on a UPI sale must survive the QR step, or the sale loops on the duplicate check.
  const forceNextRef = useRef(false);
  const [receipt, setReceipt] = useState<CounterReceiptResult | null>(null);

  const [recentToday, setRecentToday] = useState<RecentMemberChip[]>(() => {
    if (!recentStorageKey) return [];
    try {
      const parsed = JSON.parse(localStorage.getItem(recentStorageKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const plansLoadedRef = useRef(false);

  const clearDraft = useCallback(() => {
    if (!draftStorageKey) return;
    try {
      sessionStorage.removeItem(draftStorageKey);
    } catch {
      // ignore
    }
  }, [draftStorageKey]);

  const recordRecentMember = useCallback((m: { id: number; first_name: string; last_name?: string | null; member_code: string }) => {
    const chip: RecentMemberChip = {
      id: m.id,
      name: `${m.first_name} ${m.last_name || ''}`.trim(),
      member_code: m.member_code,
    };
    setRecentToday((prev) => {
      const next = [chip, ...prev.filter((x) => x.id !== chip.id)].slice(0, 5);
      if (recentStorageKey) {
        try {
          localStorage.setItem(recentStorageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, [recentStorageKey]);

  // Persist half-filled form to sessionStorage while in progress
  useEffect(() => {
    if (!draftStorageKey) return;
    if (step === 'success') {
      clearDraft();
      return;
    }
    const payload: SavedDraft = {
      querySig,
      step,
      memberId,
      action,
      amount,
      discountAmount,
      discountReason,
      dueDate,
      paymentMode,
      utrLast4,
      clientUuid,
    };
    try {
      sessionStorage.setItem(draftStorageKey, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [draftStorageKey, clearDraft, querySig, step, memberId, action, amount, discountAmount, discountReason, dueDate, paymentMode, utrLast4, clientUuid]);

  const ensurePlans = useCallback(async (): Promise<CounterPlan[]> => {
    if (plansLoadedRef.current && plans.length > 0) return plans;
    try {
      const res = await api.get<CounterPlan[]>('/membership-plans?active=1');
      const list = Array.isArray(res.data) ? res.data : [];
      setPlans(list);
      plansLoadedRef.current = true;
      return list;
    } catch {
      return plans;
    }
  }, [plans]);

  // Fetch initial plans once
  useEffect(() => {
    void ensurePlans();
  }, [ensurePlans]);

  const loadMemberDetail = useCallback(async (id: number): Promise<CounterMemberDetail | null> => {
    try {
      const res = await api.get<CounterMemberDetail>(`/members/${id}`);
      setMember(res.data);
      return res.data;
    } catch (err) {
      toast.error(errorMessage(err));
      return null;
    }
  }, []);

  // Resolve query params on mount / change
  useEffect(() => {
    let cancelled = false;
    async function initFromParams() {
      if (!queryInvoiceId && !queryMemberId) {
        if (memberId && !member) {
          setLoadingContext(true);
          await loadMemberDetail(memberId);
          if (!cancelled) setLoadingContext(false);
        }
        return;
      }

      setLoadingContext(true);
      try {
        if (queryInvoiceId) {
          const invRes = await api.get<CounterInvoice & { member_id: number }>(`/invoices/${queryInvoiceId}`);
          if (cancelled) return;
          const inv = invRes.data;
          const loadedMember = await loadMemberDetail(inv.member_id);
          if (cancelled || !loadedMember) return;
          setMemberId(loadedMember.id);

          if (!initialDraft?.action) {
            const dueAmt = Math.max(0, Number(inv.balance_due));
            const label = t('counter.clear_due', { amount: money(dueAmt, lang) });
            setAction({
              kind: 'due',
              invoiceId: inv.id,
              invoiceNumber: inv.invoice_number,
              planName: inv.membership?.plan?.name,
              totalAmount: dueAmt,
              label,
            });
            setAmount(dueAmt > 0 ? String(dueAmt) : '');
            setStep('pay');
          }
          return;
        }

        if (queryMemberId) {
          const id = parseInt(queryMemberId, 10);
          if (!id) return;
          const [loadedMember, planList] = await Promise.all([loadMemberDetail(id), ensurePlans()]);
          if (cancelled || !loadedMember) return;
          setMemberId(loadedMember.id);

          if (queryPlanId && !initialDraft?.action) {
            const targetPlan = planList.find((p) => p.id === parseInt(queryPlanId, 10));
            if (targetPlan) {
              setAction({
                kind: 'renew',
                planId: targetPlan.id,
                planName: targetPlan.name,
                totalAmount: Number(targetPlan.price),
                label: t('counter.renew_plan', { plan: targetPlan.name }),
              });
              setAmount(String(Number(targetPlan.price)));
              setStep('pay');
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(errorMessage(err));
          setStep('who');
        }
      } finally {
        if (!cancelled) setLoadingContext(false);
      }
    }

    void initFromParams();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryInvoiceId, queryMemberId, queryPlanId]);

  const handleSelectMember = useCallback(async (summary: CounterMemberSummary) => {
    setPayError(null);
    setDupSale(null);
    setMemberId(summary.id);
    setAction(null);
    setAmount('');
    setDiscountAmount('');
    setDiscountReason('');
    setUtrLast4('');
    setClientUuid(generateUuid());
    setLoadingContext(true);
    setStep('what');

    const loaded = await loadMemberDetail(summary.id);
    setLoadingContext(false);
    if (!loaded) {
      setStep('who');
    }
  }, [loadMemberDetail]);

  const handleSelectAction = useCallback((selection: CounterSelection) => {
    setPayError(null);
    setDupSale(null);
    setAction(selection);
    setAmount(selection.totalAmount > 0 ? String(selection.totalAmount) : '');
    setDiscountAmount('');
    setDiscountReason('');
    setDueDate(addDaysIso(7));
    setClientUuid(generateUuid());
    setStep('pay');
  }, []);

  const netPayable = useMemo(() => {
    if (!action) return 0;
    const disc = action.kind === 'renew' || action.kind === 'new'
      ? Math.max(0, parseFloat(discountAmount || '0') || 0)
      : 0;
    return Math.max(0, Math.round((action.totalAmount - disc) * 100) / 100);
  }, [action, discountAmount]);

  const paidNumeric = Math.max(0, parseFloat(amount || '0') || 0);
  const isPartial = Boolean(action && netPayable > 0 && paidNumeric > 0 && paidNumeric < netPayable - 0.005);

  const gymSettings = (user?.gym?.settings || {}) as Record<string, unknown>;
  const upiId = typeof gymSettings.upi_id === 'string' ? gymSettings.upi_id.trim() : '';
  const upiPayeeName = (typeof gymSettings.upi_payee_name === 'string' && gymSettings.upi_payee_name.trim())
    ? gymSettings.upi_payee_name.trim()
    : (user?.gym?.name || 'Gym');
  const receiptFooter = typeof gymSettings.receipt_footer === 'string' ? gymSettings.receipt_footer : null;
  const receiptLangPref = typeof gymSettings.receipt_language === 'string' ? gymSettings.receipt_language : 'member';

  const submitPayment = useCallback(async (options?: { force?: boolean; confirmUpi?: boolean }) => {
    if (!member || !action || submitting) return;

    if (paidNumeric <= 0) {
      setPayError(t('validation.amount_positive', 'Enter an amount greater than 0.'));
      return;
    }

    forceNextRef.current = Boolean(options?.force) || (Boolean(options?.confirmUpi) && forceNextRef.current);

    // If UPI mode chosen on StepPay and gym has UPI ID configured, show large UPI QR step first
    if (paymentMode === 'upi' && upiId && step === 'pay' && !options?.confirmUpi) {
      setPayError(null);
      setStep('upi');
      return;
    }

    setSubmitting(true);
    setPayError(null);
    setDupSale(null);

    const discVal = action.kind === 'renew' || action.kind === 'new'
      ? Math.max(0, parseFloat(discountAmount || '0') || 0)
      : 0;
    const confirmedUpiNote = paymentMode === 'upi'
      ? `UPI confirmed by ${user?.name || 'Staff'}${utrLast4.trim() ? ` (UTR ${utrLast4.trim()})` : ''}`
      : undefined;

    const fullName = `${member.first_name} ${member.last_name || ''}`.trim();
    const label = `${action.label} · ${money(paidNumeric, lang)} · ${fullName}`;
    const forceFlag = forceNextRef.current;
    forceNextRef.current = false;

    try {
      let resultPayment: { id?: number; receipt_number?: string; balance_after_payment?: number | string } | undefined;
      let resultValidTill: string | null = null;
      let resultPlanName: string | null = action.planName || null;
      let remainingDue = 0;
      let queued = false;

      if (action.kind === 'due' && action.invoiceId) {
        const body: Record<string, unknown> = {
          client_uuid: clientUuid,
          amount: paidNumeric,
          payment_method: paymentMode,
          reference_id: utrLast4.trim() || null,
          notes: confirmedUpiNote || 'Counter due collection',
        };
        if (isPartial && dueDate) {
          body.next_due_date = dueDate;
        }
        const res = await submitWithOutbox<{
          payment?: { id?: number; receipt_number?: string };
          invoice?: { balance_due?: number | string; membership?: { end_date?: string | null; plan?: { name?: string } | null } | null };
        }>(`/pending-payments/${action.invoiceId}/collect`, body, label);

        queued = Boolean(res.queued);
        resultPayment = res.data?.payment;
        remainingDue = Math.max(0, Number(res.data?.invoice?.balance_due ?? (netPayable - paidNumeric)));
        resultValidTill = res.data?.invoice?.membership?.end_date ?? member.current_membership?.end_date ?? null;
        resultPlanName = res.data?.invoice?.membership?.plan?.name ?? action.planName ?? null;
      } else if ((action.kind === 'renew' || action.kind === 'new') && action.planId) {
        const renewPayload: Record<string, unknown> = {
          client_uuid: clientUuid,
          member_id: member.id,
          membership_plan_id: action.planId,
          paid_amount: paidNumeric,
          payment_method: paymentMode,
          discount_type: discVal > 0 ? 'fixed' : 'none',
          discount_value: discVal,
          discount_reason: discVal > 0 ? (discountReason.trim() || null) : null,
          due_date: isPartial && dueDate ? dueDate : null,
          reference_id: utrLast4.trim() || null,
          notes: confirmedUpiNote || 'Counter sale',
          force: forceFlag,
        };

        try {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            throw new axios.AxiosError('Offline', 'ERR_NETWORK');
          }
          const res = await api.post<{
            payment?: { id?: number; receipt_number?: string };
            membership?: { end_date?: string | null; plan?: { name?: string } | null };
            invoice?: { balance_due?: number | string };
            member?: { outstanding_balance?: number | string };
          }>('/member-memberships/renew', renewPayload);

          resultPayment = res.data?.payment;
          resultValidTill = res.data?.membership?.end_date ?? null;
          resultPlanName = res.data?.membership?.plan?.name ?? action.planName ?? null;
          remainingDue = Math.max(0, Number(res.data?.invoice?.balance_due ?? res.data?.member?.outstanding_balance ?? (netPayable - paidNumeric)));
        } catch (err) {
          if (!isNetworkError(err)) {
            throw err;
          }
          // Queue offline through the existing /payments allowlisted endpoint (MembershipSaleService::sell handles membership_plan_id)
          const offlinePayload: Record<string, unknown> = {
            ...renewPayload,
            amount: paidNumeric,
            branch_id: activeBranchId,
          };
          delete offlinePayload.paid_amount;
          const outboxRes = await submitWithOutbox('/payments', offlinePayload, label);
          queued = Boolean(outboxRes.queued);
          remainingDue = Math.max(0, netPayable - paidNumeric);
        }
      } else {
        const body: Record<string, unknown> = {
          client_uuid: clientUuid,
          member_id: member.id,
          amount: paidNumeric,
          payment_method: paymentMode,
          branch_id: activeBranchId,
          reference_id: utrLast4.trim() || null,
          notes: confirmedUpiNote || 'Counter due payment',
        };
        const res = await submitWithOutbox<{
          id?: number;
          receipt_number?: string;
          balance_after_payment?: number | string;
          invoice?: { balance_due?: number | string };
        }>('/payments', body, label);

        queued = Boolean(res.queued);
        resultPayment = res.data;
        remainingDue = Math.max(0, Number(res.data?.balance_after_payment ?? res.data?.invoice?.balance_due ?? (netPayable - paidNumeric)));
      }

      let receiptQuery = '';
      let publicReceiptUrl: string | undefined;
      let apiReceiptUrl: string | undefined;

      if (!queued && resultPayment?.id) {
        try {
          const linkRes = await api.get<{ query: string; public_path: string; signed_api_url: string }>(`/receipts/${resultPayment.id}/link`);
          receiptQuery = linkRes.data.query || '';
          publicReceiptUrl = `${window.location.origin}${linkRes.data.public_path}`;
          apiReceiptUrl = linkRes.data.signed_api_url;
        } catch {
          // Receipt still succeeds locally even if signed link request fails transiently
        }
      } else if (queued) {
        toast.info(t('outbox.saved_offline'));
      }

      recordRecentMember(member);
      clearDraft();

      setReceipt({
        queued,
        paymentId: resultPayment?.id,
        receiptNumber: resultPayment?.receipt_number,
        receiptQuery,
        publicReceiptUrl,
        apiReceiptUrl,
        amount: paidNumeric,
        mode: paymentMode,
        memberId: member.id,
        memberName: fullName,
        memberCode: member.member_code,
        memberPhone: member.phone,
        memberLanguage: member.language,
        planName: resultPlanName,
        validTill: resultValidTill,
        remainingDue,
        utrLast4: utrLast4.trim() || undefined,
        createdAtMs: Date.now(),
        voided: false,
      });
      setStep('success');
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409 && err.response?.data?.code === 'possible_duplicate') {
        setDupSale({
          message: t('counter.dup_title'),
          memberId: member.id,
        });
        if (step === 'upi') setStep('pay');
      } else {
        setPayError(errorMessage(err));
        if (step === 'upi') setStep('pay');
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    member, action, submitting, paidNumeric, paymentMode, upiId, step, t, discountAmount, user?.name,
    utrLast4, lang, clientUuid, isPartial, dueDate, discountReason, netPayable, activeBranchId,
    recordRecentMember, clearDraft,
  ]);

  const handleVoidReceipt = useCallback(async (reason: string): Promise<boolean> => {
    if (!receipt?.paymentId || receipt.voided) return false;
    try {
      await api.post(`/payments/${receipt.paymentId}/void`, { reason: reason.trim() || t('counter.undo_reason_default') });
      setReceipt((prev) => (prev ? { ...prev, voided: true } : prev));
      toast.success(t('counter.undone_ok'));
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    }
  }, [receipt, t]);

  const resetToWho = useCallback(() => {
    clearDraft();
    setReceipt(null);
    setDupSale(null);
    setPayError(null);
    setMemberId(null);
    setMember(null);
    setAction(null);
    setAmount('');
    setDiscountAmount('');
    setDiscountReason('');
    setUtrLast4('');
    setPaymentMode('cash');
    setClientUuid(generateUuid());
    setStep('who');
    if (querySig) {
      setSearchParams({}, { replace: true });
    }
  }, [clearDraft, querySig, setSearchParams]);

  const handleBack = useCallback(() => {
    setPayError(null);
    if (step === 'upi') {
      setStep('pay');
      return;
    }
    if (step === 'pay' && !queryInvoiceId && !queryPlanId) {
      setStep('what');
      return;
    }
    if (step === 'what' && !queryMemberId) {
      resetToWho();
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  }, [step, queryInvoiceId, queryPlanId, queryMemberId, resetToWho, navigate]);

  const handleCancel = useCallback(() => {
    clearDraft();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  }, [clearDraft, navigate]);

  const setKindHint = useCallback((kind: CounterActionKind) => kind, []);
  void setKindHint;

  return {
    step,
    setStep,
    queryMode,
    member,
    plans,
    recentToday,
    loadingContext,
    action,
    amount,
    setAmount,
    discountAmount,
    setDiscountAmount,
    discountReason,
    setDiscountReason,
    dueDate,
    setDueDate,
    paymentMode,
    setPaymentMode,
    utrLast4,
    setUtrLast4,
    netPayable,
    paidNumeric,
    isPartial,
    submitting,
    payError,
    dupSale,
    receipt,
    upiId,
    upiPayeeName,
    receiptFooter,
    receiptLangPref,
    gymName: user?.gym?.name || 'Gym',
    isOwner: user?.role === 'gym_owner',
    handleSelectMember,
    handleSelectAction,
    submitPayment,
    handleVoidReceipt,
    resetToWho,
    handleBack,
    handleCancel,
    addDaysIso,
  };
}
