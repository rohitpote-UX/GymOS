import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, MessageCircle, RotateCcw } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { formatDate, money } from '../../lib/formatters';
import { buildWaUrl } from '../../lib/whatsapp';
import {
  Button,
  Card,
  ChoiceChips,
  Field,
  ListRow,
  MoneyField,
  PageHeader,
  SkeletonCard,
  StatusPill,
  StepHeader,
  SuccessTick,
  Tabs,
} from '../../components/ui';
import { CloseHistory, type ClosingRecord } from './CloseHistory';
import {
  EMPTY_DENOMINATIONS,
  NoteCounter,
  sumDenominations,
  type DenominationsMap,
} from './NoteCounter';

interface CashCollector {
  user_id: number | null;
  name: string;
  amount: number;
}

interface ClosingSummary {
  branch_id: number;
  closing_date: string;
  opening_cash: number;
  cash_collected: number;
  cash_expenses: number;
  expected_cash_in_hand: number;
  total_upi_collected: number;
  total_card_collected: number;
  total_bank_transfer_collected: number;
  total_collections: number;
  by_collector?: CashCollector[];
}

export default function CloseDay() {
  const { t, i18n } = useTranslation();
  const { activeBranchId, user } = useAuth();

  const [tab, setTab] = useState<'today' | 'history'>('today');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<ClosingSummary | null>(null);
  const [existing, setExisting] = useState<ClosingRecord | null>(null);
  const [history, setHistory] = useState<ClosingRecord[]>([]);

  const [denominations, setDenominations] = useState<DenominationsMap>(EMPTY_DENOMINATIONS);
  const [manualMode, setManualMode] = useState(false);
  const [manualTotal, setManualTotal] = useState<number | ''>('');
  const [openingCash, setOpeningCash] = useState<number | ''>('');
  const [reasonChip, setReasonChip] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isOwner = user?.role === 'gym_owner' || user?.role === 'super_admin';
  const isClosedToday = existing?.status === 'closed';

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const params = activeBranchId ? { branch_id: activeBranchId } : undefined;
      const [resCurrent, resHistory] = await Promise.all([
        api.get<{ closing: ClosingRecord | null; summary: ClosingSummary }>('/cash-closings/current', {
          params,
        }),
        api.get<{ data?: ClosingRecord[] } | ClosingRecord[]>('/cash-closings/history', { params }),
      ]);
      setSummary(resCurrent.data.summary);
      const closing = resCurrent.data.closing;
      setExisting(closing);
      const list = Array.isArray(resHistory.data) ? resHistory.data : resHistory.data?.data || [];
      setHistory(list);

      if (closing?.status === 'closed') {
        setStep(3);
        setManualMode(true);
        setManualTotal(Number(closing.actual_cash_in_hand));
      } else {
        setStep(1);
        setOpeningCash(Number(resCurrent.data.summary?.opening_cash || 0) || '');
      }
      setReopenReason('');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const countedTotal = manualMode ? Number(manualTotal) || 0 : sumDenominations(denominations);
  const openingNum = Number(openingCash) || 0;
  const expectedCash = summary?.expected_cash_in_hand ?? 0;
  const diff = countedTotal - expectedCash;

  const handleCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosedToday && !reopenReason.trim()) {
      toast.error(t('cash.reopen_register', 'Enter reason to reopen'));
      return;
    }

    const reasonText = reasonChip ? `[${reasonChip}] ${notes}`.trim() : notes.trim();
    setSubmitting(true);
    try {
      await api.post('/cash-closings/close', {
        branch_id: activeBranchId,
        closing_date: summary?.closing_date,
        opening_cash: openingNum,
        actual_cash_in_hand: countedTotal,
        denominations: manualMode ? null : denominations,
        notes: reasonText || null,
        ...(isClosedToday ? { reopen_reason: reopenReason.trim() } : {}),
      });
      toast.success(t('common.saved', 'Saved'));
      await loadStatus();
      setStep(3);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const sendToOwner = () => {
    const dateLabel = summary?.closing_date || new Date().toISOString().slice(0, 10);
    const closedAmount = existing ? Number(existing.actual_cash_in_hand) : countedTotal;
    const msg = [
      `${user?.gym?.name || 'Gym'} — ${formatDate(dateLabel, i18n.language)}`,
      `${t('cash.should_be', 'Expected')}: ${money(expectedCash, i18n.language)}`,
      `${t('cash.you_counted', 'Counted')}: ${money(closedAmount, i18n.language)}`,
      `${t('money.upi_bank', 'UPI')}: ${money(summary?.total_upi_collected || 0, i18n.language)}`,
      `${t('money.card', 'Card')}: ${money(summary?.total_card_collected || 0, i18n.language)}`,
    ].join('\n');
    window.open(buildWaUrl('', msg), '_blank', 'noopener,noreferrer');
  };

  const stepTitle =
    step === 1
      ? t('cash.step_count', 'Count notes')
      : step === 2
        ? t('cash.step_check', 'Check')
        : t('cash.step_done', 'Done');

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-5">
      <PageHeader
        title={t('cash.title', 'Close day')}
        action={
          <Tabs
            value={tab}
            onChange={(v) => setTab(v as 'today' | 'history')}
            items={[
              { value: 'today', label: t('money.today_entries', 'Today') },
              { value: 'history', label: t('common.history', 'History'), count: history.length },
            ]}
          />
        }
      />

      {loading && !summary ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : tab === 'history' ? (
        <CloseHistory history={history} />
      ) : (
        <div className="space-y-5">
          <StepHeader
            step={step}
            total={3}
            title={stepTitle}
            onBack={step === 2 ? () => setStep(1) : undefined}
          />

          {step === 1 && (
            <div className="space-y-4">
              <MoneyField
                label={t('finance.opening_cash', 'Opening cash in drawer')}
                value={openingCash}
                onChange={setOpeningCash}
              />
              <NoteCounter
                denominations={denominations}
                onChangeDenominations={setDenominations}
                manualMode={manualMode}
                onToggleManualMode={() => setManualMode((m) => !m)}
                manualTotal={manualTotal}
                onChangeManualTotal={setManualTotal}
              />
              <Button size="lg" fullWidth onClick={() => setStep(2)}>
                {t('common.next', 'Next')}
              </Button>
            </div>
          )}

          {step === 2 && (
            <form onSubmit={handleCloseDay} className="space-y-4">
              <Card variant="surface" padding="none" className="divide-y divide-ak-line">
                <ListRow
                  title={t('cash.should_be', 'Should be in drawer')}
                  trailing={
                    <span className="ak-h3 font-bold tabular-nums">{money(expectedCash, i18n.language)}</span>
                  }
                />
                <ListRow
                  title={t('cash.you_counted', 'You counted')}
                  trailing={
                    <span className="ak-h3 font-bold tabular-nums">{money(countedTotal, i18n.language)}</span>
                  }
                />
                <ListRow
                  title={t('finance.difference', 'Difference')}
                  trailing={
                    diff === 0 ? (
                      <StatusPill status="paid" label={t('cash.exact_match', 'Exact match')} />
                    ) : diff < 0 ? (
                      <StatusPill
                        status="expired"
                        label={t('cash.short_by', 'Short {{amount}}', {
                          amount: money(Math.abs(diff), i18n.language),
                        })}
                      />
                    ) : (
                      <StatusPill
                        status="due"
                        label={t('cash.extra_by', 'Extra {{amount}}', {
                          amount: money(diff, i18n.language),
                        })}
                      />
                    )
                  }
                />
                <ListRow
                  title={`${t('money.upi_bank', 'UPI')} / ${t('money.card', 'Card')}`}
                  trailing={
                    <span className="ak-body tabular-nums text-ak-ink-2">
                      {money((summary?.total_upi_collected || 0) + (summary?.total_card_collected || 0), i18n.language)}
                    </span>
                  }
                />
              </Card>

              {summary?.by_collector && summary.by_collector.length > 0 && (
                <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
                  <div className="px-4 py-2.5 ak-small font-semibold text-ak-muted bg-ak-sunken">
                    {t('cash.collected_by', 'Collected by')}
                  </div>
                  {summary.by_collector.map((col, idx) => (
                    <ListRow
                      key={col.user_id ?? idx}
                      title={col.name}
                      trailing={<span className="ak-body font-semibold tabular-nums">{money(col.amount, i18n.language)}</span>}
                    />
                  ))}
                </Card>
              )}

              {diff !== 0 && (
                <Card variant="surface" padding="md" className="space-y-3">
                  <ChoiceChips
                    label={t('money.refund_reason', 'Reason for difference')}
                    value={reasonChip}
                    onChange={setReasonChip}
                    options={[
                      { value: 'change', label: t('cash.reason_change', 'Change given') },
                      { value: 'expense', label: t('cash.reason_expense', 'Small expense') },
                      { value: 'mistake', label: t('cash.reason_mistake', 'Counting mistake') },
                      { value: 'other', label: t('cash.reason_other', 'Other') },
                    ]}
                  />
                  <Field
                    label={t('common.notes', 'Notes')}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Card>
              )}

              {isClosedToday && isOwner && (
                <Field
                  label={t('cash.reopen_register', 'Reason to reopen & re-close')}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  required
                />
              )}

              <Button
                type="submit"
                size="lg"
                variant="primary"
                fullWidth
                loading={submitting}
                icon={<Lock className="w-4 h-4" />}
              >
                {t('cash.confirm_close', 'Confirm and close')}
              </Button>
            </form>
          )}

          {step === 3 && (
            <Card variant="surface" padding="lg" className="space-y-5 text-center">
              <div className="flex justify-center">
                <SuccessTick
                  title={t('money.closed_today', "Today's cash closed")}
                  subtitle={
                    existing?.closed_by?.name
                      ? `${existing.closed_by.name} · ${money(Number(existing.actual_cash_in_hand), i18n.language)}`
                      : money(countedTotal, i18n.language)
                  }
                />
              </div>

              <div className="space-y-2.5">
                <Button
                  size="lg"
                  fullWidth
                  icon={<MessageCircle className="w-5 h-5" />}
                  onClick={sendToOwner}
                >
                  {t('cash.send_to_owner', 'Send to owner on WhatsApp')}
                </Button>
                {isOwner && (
                  <Button
                    variant="secondary"
                    fullWidth
                    icon={<RotateCcw className="w-4 h-4" />}
                    onClick={() => setStep(1)}
                  >
                    {t('cash.reopen_register', 'Reopen register')}
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
