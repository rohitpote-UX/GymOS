import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, MessageCircle, Printer, RotateCcw } from 'lucide-react';
import { confirmSheet } from '../../components/feedback/feedbackStore';
import { Button, Card, Field, Sheet, StatusPill, SuccessTick } from '../../components/ui';
import { money, shortDate } from '../../lib/formatters';
import { openWhatsApp } from '../../lib/whatsapp';
import { buildReceiptText, formatReceiptMode, resolveReceiptLanguage } from './receiptText';
import type { CounterReceiptResult } from './types';

interface SuccessScreenProps {
  receipt: CounterReceiptResult;
  gymName: string;
  receiptFooter: string | null;
  receiptLangPref: string;
  onVoid: (reason: string) => Promise<boolean>;
  onNextPerson: () => void;
}

const TEN_MIN_MS = 10 * 60 * 1000;

export default function SuccessScreen({
  receipt,
  gymName,
  receiptFooter,
  receiptLangPref,
  onVoid,
  onNextPerson,
}: SuccessScreenProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoReason, setUndoReason] = useState(() => t('counter.undo_reason_default'));
  const [voiding, setVoiding] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const canUndoWindow = !receipt.queued && !receipt.voided && Boolean(receipt.paymentId) && (nowMs - receipt.createdAtMs < TEN_MIN_MS);
  const targetLang = resolveReceiptLanguage(receiptLangPref, receipt.memberLanguage, lang);

  const handleSendWhatsApp = () => {
    if (!receipt.memberPhone || receipt.queued) return;
    const text = buildReceiptText({
      gymName,
      memberName: receipt.memberName,
      amount: receipt.amount,
      paymentMethod: receipt.mode,
      receiptNumber: receipt.receiptNumber,
      planName: receipt.planName,
      validUntil: receipt.validTill,
      remainingDue: receipt.remainingDue,
      footer: receiptFooter,
      receiptUrl: receipt.publicReceiptUrl,
      lang: targetLang,
    });
    openWhatsApp(receipt.memberPhone, text);
  };

  const handleConfirmUndo = async () => {
    setUndoOpen(false);
    const ok = await confirmSheet({
      title: t('counter.undo_10m'),
      message: t('counter.undo_confirm', { receipt: receipt.receiptNumber || '' }),
      confirmText: t('counter.undo_10m'),
      danger: true,
    });
    if (!ok) return;

    setVoiding(true);
    try {
      await onVoid(undoReason);
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="space-y-5">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .ak-print-receipt, .ak-print-receipt * { visibility: visible !important; }
          .ak-print-receipt {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            max-width: 100% !important;
            padding: 6mm !important;
            background: #fff !important;
            color: #000 !important;
            border: none !important;
            box-shadow: none !important;
          }
          .ak-no-print { display: none !important; }
        }
      `}</style>

      <div className="ak-no-print">
        <SuccessTick
          amount={receipt.amount}
          title={t('counter.received_title', { amount: money(receipt.amount, lang) })}
          subtitle={receipt.memberName}
        />
      </div>

      {/* Receipt summary + print block */}
      <Card padding="md" className="ak-print-receipt space-y-2.5 ak-small">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-ak-line">
          <div>
            <div className="ak-body font-bold text-ak-ink">{gymName}</div>
            <div className="ak-tiny text-ak-muted">{t('receipt.title')}</div>
          </div>
          {receipt.queued ? (
            <StatusPill status="due" label={t('counter.waiting_send')} dot />
          ) : receipt.voided ? (
            <StatusPill status="expired" label={t('receipt.voided_banner')} dot />
          ) : (
            <StatusPill status="paid" label={t('status.paid')} dot />
          )}
        </div>

        <div className="flex justify-between gap-3">
          <span className="text-ak-muted">{t('receipt.member')}</span>
          <span className="font-semibold text-ak-ink text-right">
            {receipt.memberName} · <span className="font-mono">{receipt.memberCode}</span>
          </span>
        </div>

        {receipt.receiptNumber && (
          <div className="flex justify-between gap-3">
            <span className="text-ak-muted">{t('receipt.receipt_no')}</span>
            <span className="font-mono font-semibold text-ak-ink">{receipt.receiptNumber}</span>
          </div>
        )}

        <div className="flex justify-between gap-3">
          <span className="text-ak-muted">{t('receipt.amount_paid')}</span>
          <span className="font-bold text-ak-ink tabular-nums">{money(receipt.amount, lang)}</span>
        </div>

        <div className="flex justify-between gap-3">
          <span className="text-ak-muted">{t('receipt.mode')}</span>
          <span className="font-semibold text-ak-ink">{formatReceiptMode(receipt.mode, lang)}</span>
        </div>

        {receipt.planName && (
          <div className="flex justify-between gap-3">
            <span className="text-ak-muted">{t('receipt.plan')}</span>
            <span className="font-semibold text-ak-ink">{receipt.planName}</span>
          </div>
        )}

        {receipt.validTill && (
          <div className="flex justify-between gap-3">
            <span className="text-ak-muted">{t('counter.new_end_date', { date: '' }).trim()}</span>
            <span className="font-semibold text-ak-ink tabular-nums">{shortDate(receipt.validTill, lang)}</span>
          </div>
        )}

        {receipt.remainingDue > 0 && (
          <div className="flex justify-between gap-3 pt-1.5 border-t border-ak-line">
            <span className="text-ak-muted">{t('receipt.remaining_due')}</span>
            <span className="font-bold text-[var(--ak-amber-pill-ink)] tabular-nums">
              {money(receipt.remainingDue, lang)}
            </span>
          </div>
        )}

        {receiptFooter && (
          <div className="pt-2 border-t border-ak-line text-center ak-tiny text-ak-muted">
            {receiptFooter}
          </div>
        )}
      </Card>

      <div className="space-y-2.5 ak-no-print">
        {!receipt.queued && !receipt.voided && receipt.memberPhone && (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            icon={<MessageCircle className="w-5 h-5" />}
            onClick={handleSendWhatsApp}
            className="min-h-[54px] ak-body"
          >
            {t('counter.send_whatsapp')}
          </Button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            size="lg"
            icon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            {t('counter.print')}
          </Button>
          <Button
            variant={receipt.queued ? 'primary' : 'secondary'}
            size="lg"
            icon={<ArrowRight className="w-4 h-4" />}
            onClick={onNextPerson}
          >
            {t('counter.next_person')}
          </Button>
        </div>

        {canUndoWindow && (
          <div className="pt-2 flex items-center justify-center gap-2 ak-small text-ak-muted">
            <span>{t('counter.undo_hint')}</span>
            <button
              type="button"
              disabled={voiding}
              onClick={() => {
                setUndoReason(t('counter.undo_reason_default'));
                setUndoOpen(true);
              }}
              className="font-semibold text-ak-red underline inline-flex items-center gap-1 cursor-pointer min-h-[44px]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('counter.undo_10m')}</span>
            </button>
          </div>
        )}
      </div>

      <Sheet
        open={undoOpen}
        onClose={() => setUndoOpen(false)}
        title={t('counter.undo_10m')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setUndoOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={handleConfirmUndo}>
              {t('counter.undo_10m')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="ak-small text-ak-ink-2">
            {t('counter.undo_confirm', { receipt: receipt.receiptNumber || '' })}
          </p>
          <Field
            label={t('counter.undo_reason_label')}
            value={undoReason}
            onChange={(e) => setUndoReason(e.target.value)}
            required
          />
        </div>
      </Sheet>
    </div>
  );
}
