import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { confirmSheet, toast } from '../../components/feedback/feedbackStore';
import { money } from '../../lib/formatters';
import { Button, Field, MoneyField, Sheet } from '../../components/ui';
import type { MoneyEntry } from './useMoneyToday';

interface Props {
  entry: MoneyEntry | null;
  canRefund: boolean;
  canVoid: boolean;
  onClose: () => void;
  onDone: () => void;
}

export const RefundSheet: React.FC<Props> = ({
  entry,
  canRefund,
  canVoid,
  onClose,
  onDone,
}) => {
  const { t, i18n } = useTranslation();
  const [reason, setReason] = useState('');
  const [customAmount, setCustomAmount] = useState<number | ''>('');
  const [submitting, setSubmitting] = useState(false);

  if (!entry) return null;

  const isPayment = entry.kind === 'payment';
  const absAmount = Math.abs(entry.amount);
  const effectiveAmount = typeof customAmount === 'number' ? customAmount : absAmount;

  const handleVoid = async () => {
    const ok = await confirmSheet({
      title: t('money.void_receipt', 'Void (mistake)'),
      message: `${entry.title} (${money(absAmount, i18n.language)})`,
      confirmText: t('money.void_receipt', 'Void'),
      danger: true,
    });
    if (!ok) return;

    setSubmitting(true);
    try {
      await api.post(`/payments/${entry.record_id}/void`, {
        reason: reason.trim() || 'Entry mistake',
      });
      toast.success(t('common.saved', 'Saved'));
      setReason('');
      setCustomAmount('');
      onDone();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAmount || effectiveAmount <= 0 || effectiveAmount > absAmount) {
      toast.error(t('common.invalid_amount', 'Enter a valid amount'));
      return;
    }
    const ok = await confirmSheet({
      title: t('money.refund_or_void', 'Refund'),
      message: `${entry.title} (${money(effectiveAmount, i18n.language)})`,
      confirmText: t('payments.refund', 'Refund'),
      danger: true,
    });
    if (!ok) return;

    setSubmitting(true);
    try {
      await api.post(`/payments/${entry.record_id}/refund`, {
        refund_amount: effectiveAmount,
        notes: reason.trim() || 'Member refund',
        payment_method: entry.method || 'cash',
      });
      toast.success(t('common.saved', 'Saved'));
      setReason('');
      setCustomAmount('');
      onDone();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={Boolean(entry)}
      onClose={onClose}
      title={entry.title}
      subtitle={`${entry.subtitle} · ${money(Math.abs(entry.amount), i18n.language)}`}
    >
      <div className="space-y-4">
        {entry.receipt_number && (
          <Link to={`/r/${encodeURIComponent(entry.receipt_number)}`} className="block">
            <Button variant="secondary" fullWidth icon={<ExternalLink className="w-4 h-4" />}>
              {t('member_app.view_receipt', 'Receipt')} ({entry.receipt_number})
            </Button>
          </Link>
        )}

        {isPayment && (canVoid || canRefund) && (
          <form onSubmit={handleRefund} className="space-y-3 pt-2 border-t border-ak-line">
            {canRefund && (
              <MoneyField
                label={t('payments.refund_amount', 'Refund amount')}
                value={customAmount === '' ? absAmount : customAmount}
                onChange={setCustomAmount}
                max={absAmount}
                fullAmount={absAmount}
              />
            )}
            <Field
              label={t('money.refund_reason', 'Reason')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('ui.e_g_entered_twice_plan', 'e.g. Entered twice / Plan cancelled')}
            />
            {canVoid && entry.can_void && (
              <Button
                variant="secondary"
                fullWidth
                disabled={submitting}
                onClick={handleVoid}
              >
                {t('money.void_receipt', 'Void (mistake)')}
              </Button>
            )}
            {canRefund && (
              <Button
                type="submit"
                variant="danger"
                fullWidth
                loading={submitting}
              >
                {t('payments.refund', 'Issue Refund')}
              </Button>
            )}
          </form>
        )}
      </div>
    </Sheet>
  );
};

export default RefundSheet;
