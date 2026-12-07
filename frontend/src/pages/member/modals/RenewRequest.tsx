import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../../api/client';
import { Button, Sheet } from '../../../components/ui';
import type { MembershipPlanOption } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  plans: MembershipPlanOption[];
  onLoadPlans: () => Promise<void>;
  onSubmit: (planId: number | null, notes: string) => Promise<void>;
}

export const RenewRequest: React.FC<Props> = ({
  open,
  onClose,
  plans,
  onLoadPlans,
  onSubmit,
}) => {
  const { t } = useTranslation();
  const [planId, setPlanId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      onLoadPlans();
    }
  }, [open, onLoadPlans]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSubmitting(true);
    try {
      await onSubmit(planId ? Number(planId) : null, notes);
      setNotes('');
      onClose();
    } catch (err) {
      setErrMsg(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('member_app.ask_to_renew', 'Ask to renew')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errMsg && (
          <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
            {errMsg}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="ak-small font-semibold text-ak-ink-2 block">
            {t('ui.select_preferred_package', 'Select Preferred Package')}
          </label>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-ak-surface border border-ak-line text-sm text-ak-ink"
          >
            <option value="">{t('ui.keep_same_package', 'Keep Same Package')}</option>
            {plans.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} (₹{Number(pl.price).toLocaleString('en-IN')})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="ak-small font-semibold text-ak-ink-2 block">
            {t('member_app.notes_optional', 'Reason or note (optional)')}
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('ui.e_g_will_pay_at', 'e.g. Will pay at reception tomorrow')}
            className="w-full px-3 py-2.5 rounded-xl bg-ak-surface border border-ak-line text-sm text-ak-ink"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" loading={submitting}>
            {t('common.submit', 'Submit')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
};

export default RenewRequest;
