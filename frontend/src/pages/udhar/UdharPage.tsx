import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal, Receipt } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { formatDate, money } from '../../lib/formatters';
import {
  Button,
  Card,
  EmptyState,
  HisaabStrip,
  ListRow,
  PageHeader,
  SearchBox,
  Sheet,
  SkeletonCard,
  SkeletonRow,
  Tabs,
} from '../../components/ui';
import {
  ReminderConfirmSheet,
  type ReminderResultKind,
} from '../../features/reminders/ReminderConfirmSheet';
import { AgingView } from './AgingView';
import { DiscountsView } from './DiscountsView';
import { UdharRow } from './UdharRow';
import { useUdhar, type UdharBucket, type UdharInvoice } from './useUdhar';

export default function UdharPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const {
    bucket,
    setBucket,
    search,
    setSearch,
    kpis,
    invoices,
    loading,
    page,
    lastPage,
    setPage,
    refresh,
  } = useUdhar(activeBranchId);

  const [moreView, setMoreView] = useState<'none' | 'menu' | 'aging' | 'discounts'>('none');
  const [selectedInvoice, setSelectedInvoice] = useState<UdharInvoice | null>(null);
  const [remindingId, setRemindingId] = useState<number | null>(null);
  const [pendingReminder, setPendingReminder] = useState<{
    id: number;
    memberName: string;
  } | null>(null);
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);
  const [submittingResult, setSubmittingResult] = useState(false);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && pendingReminder) {
        setShowConfirmSheet(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [pendingReminder]);

  const handleTakeFee = (inv: UdharInvoice) => {
    const params = new URLSearchParams();
    if (inv.member?.id) params.set('member_id', String(inv.member.id));
    params.set('invoice_id', String(inv.id));
    navigate(`/counter?${params.toString()}`);
  };

  const handleRemind = async (inv: UdharInvoice) => {
    if (!inv.member?.id) return;
    setRemindingId(inv.id);
    try {
      const { data } = await api.post<{ id: number; wa_url: string }>('/reminders/open', {
        member_id: inv.member.id,
        rule_key: 'manual',
        amount_due: inv.balance_due,
      });
      const memberName = `${inv.member.first_name} ${inv.member.last_name || ''}`.trim();
      setPendingReminder({ id: data.id, memberName });
      setShowConfirmSheet(true);
      window.open(data.wa_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemindingId(null);
    }
  };

  const handleReminderResult = async (result: ReminderResultKind) => {
    if (!pendingReminder) {
      setShowConfirmSheet(false);
      return;
    }
    setSubmittingResult(true);
    try {
      await api.post(`/reminders/${pendingReminder.id}/result`, { result });
      setShowConfirmSheet(false);
      setPendingReminder(null);
      if (result === 'confirmed') {
        toast.success(t('reminders.yes_sent', 'Reminder marked as sent'));
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmittingResult(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('udhar.title', 'To collect')}
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={<MoreHorizontal className="w-4 h-4" />}
            onClick={() => setMoreView('menu')}
          >
            {t('common.more', 'More')}
          </Button>
        }
      />

      {loading && invoices.length === 0 ? (
        <SkeletonCard />
      ) : (
        <HisaabStrip
          label={t('udhar.title', 'To collect')}
          amount={kpis.total_outstanding}
          tone={kpis.total_outstanding === 0 ? 'green' : 'amber'}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 ak-body-sm text-white/80 tabular-nums">
              <span>
                {t('money.people_count', '{{count}} people', { count: kpis.people_count })}
              </span>
              {kpis.collected_today > 0 && (
                <span>
                  {t('money.came_in', 'Came in')}: +{money(kpis.collected_today, i18n.language)}
                </span>
              )}
            </div>
          }
          action={
            <Button size="sm" variant="primary" onClick={() => navigate('/counter')}>
              {t('money.take_fee', 'Take fee')}
            </Button>
          }
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          value={bucket}
          onChange={(v) => setBucket(v as UdharBucket)}
          items={[
            { value: 'late', label: t('udhar.late', 'Late') },
            { value: 'soon', label: t('udhar.soon', 'Due this week') },
            { value: 'all', label: t('udhar.all', 'All') },
          ]}
        />
        <div className="w-full sm:w-64">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('common.search', 'Search member or phone')}
          />
        </div>
      </div>

      {loading ? (
        <Card variant="surface" padding="none" className="divide-y divide-ak-line">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </Card>
      ) : invoices.length === 0 ? (
        <EmptyState
          title={t('udhar.title', 'To collect')}
          description={t('udhar.all_clear', 'All fees paid. No pending dues.')}
        />
      ) : (
        <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
          {invoices.map((inv) => (
            <UdharRow
              key={inv.id}
              invoice={inv}
              reminding={remindingId === inv.id}
              onTakeFee={handleTakeFee}
              onRemind={handleRemind}
              onSelect={setSelectedInvoice}
            />
          ))}
        </Card>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-between">
          <Button
            size="sm"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t('common.back', 'Previous')}
          </Button>
          <span className="ak-small text-ak-muted tabular-nums">
            {page} / {lastPage}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={page >= lastPage}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
          >
            {t('common.next', 'Next')}
          </Button>
        </div>
      )}

      {/* Invoice detail sheet */}
      <Sheet
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={
          selectedInvoice?.member
            ? `${selectedInvoice.member.first_name} ${selectedInvoice.member.last_name || ''}`.trim()
            : selectedInvoice?.invoice_number || ''
        }
        subtitle={selectedInvoice?.invoice_number}
      >
        {selectedInvoice && (
          <div className="space-y-4">
            <Card variant="surface" padding="none" className="divide-y divide-ak-line">
              <ListRow
                title={t('counter.total_label', 'Bill amount')}
                trailing={<span className="ak-body tabular-nums">{money(selectedInvoice.total_amount, i18n.language)}</span>}
              />
              {Number(selectedInvoice.discount_amount) > 0 && (
                <ListRow
                  title={t('udhar.discounts', 'Discount')}
                  trailing={<span className="ak-body tabular-nums">-{money(selectedInvoice.discount_amount, i18n.language)}</span>}
                />
              )}
              <ListRow
                title={t('counter.paid_label', 'Paid')}
                trailing={<span className="ak-body text-ak-green tabular-nums">{money(selectedInvoice.paid_amount, i18n.language)}</span>}
              />
              <ListRow
                title={t('udhar.title', 'Balance due')}
                trailing={<span className="ak-h3 font-bold tabular-nums">{money(selectedInvoice.balance_due, i18n.language)}</span>}
              />
              <ListRow
                title={t('common.due_date', 'Due date')}
                trailing={<span className="ak-body">{formatDate(selectedInvoice.due_date, i18n.language)}</span>}
              />
            </Card>
            <Button
              fullWidth
              size="lg"
              icon={<Receipt className="w-5 h-5" />}
              onClick={() => {
                const inv = selectedInvoice;
                setSelectedInvoice(null);
                handleTakeFee(inv);
              }}
            >
              {t('money.take_fee', 'Take fee')}
            </Button>
          </div>
        )}
      </Sheet>

      {/* More menu & Aging / Discounts sheets */}
      <Sheet
        open={moreView !== 'none'}
        onClose={() => {
          setMoreView('none');
          refresh();
        }}
        title={
          moreView === 'aging'
            ? t('udhar.aging', 'Aging')
            : moreView === 'discounts'
              ? t('udhar.discounts', 'Discounts')
              : t('common.more', 'More')
        }
      >
        {moreView === 'menu' && (
          <div className="space-y-2.5">
            <Button fullWidth variant="secondary" onClick={() => setMoreView('aging')}>
              {t('udhar.aging', 'Aging')}
            </Button>
            <Button fullWidth variant="secondary" onClick={() => setMoreView('discounts')}>
              {t('udhar.discounts', 'Discounts')}
            </Button>
          </div>
        )}
        {moreView === 'aging' && <AgingView branchId={activeBranchId} />}
        {moreView === 'discounts' && <DiscountsView />}
      </Sheet>

      <ReminderConfirmSheet
        open={showConfirmSheet}
        memberName={pendingReminder?.memberName}
        submitting={submittingResult}
        onClose={() => setShowConfirmSheet(false)}
        onResult={handleReminderResult}
      />
    </div>
  );
}
