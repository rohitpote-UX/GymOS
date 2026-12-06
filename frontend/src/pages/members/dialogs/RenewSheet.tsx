import type React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../../components/ui';
import { money } from '../../../lib/formatters';
import type { MemberDetail, MembershipPlan } from '../types';

interface RenewSheetProps {
  member: MemberDetail;
  plans: MembershipPlan[];
  renewPlanId: string;
  setRenewPlanId: (id: string) => void;
  renewPaidAmount: string;
  setRenewPaidAmount: (v: string) => void;
  renewDiscountAmount: string;
  setRenewDiscountAmount: (v: string) => void;
  renewDiscountReason: string;
  setRenewDiscountReason: (v: string) => void;
  renewPaymentDueDate: string;
  setRenewPaymentDueDate: (v: string) => void;
  renewPaymentMethod: string;
  setRenewPaymentMethod: (v: string) => void;
  dupSalePrompt: { message: string; existingId?: number } | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onForceSell: () => void;
}

export default function RenewSheet({
  member, plans, renewPlanId, setRenewPlanId, renewPaidAmount, setRenewPaidAmount,
  renewDiscountAmount, setRenewDiscountAmount, renewDiscountReason, setRenewDiscountReason,
  renewPaymentDueDate, setRenewPaymentDueDate, renewPaymentMethod, setRenewPaymentMethod,
  dupSalePrompt, saving, onClose, onSubmit, onForceSell,
}: RenewSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const selectedPlan = renewPlanId ? plans.find((x) => x.id === parseInt(renewPlanId, 10)) : undefined;
  const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
  const disc = parseFloat(renewDiscountAmount || '0') || 0;
  const finalPrice = Math.max(0, basePrice - disc);
  const paid = parseFloat(renewPaidAmount || '0') || 0;
  const pendingDue = Math.max(0, finalPrice - paid);

  const paymentOptions = [
    { value: 'upi', label: t('today.upi') },
    { value: 'cash', label: t('today.cash') },
    { value: 'card', label: t('today.card') },
    { value: 'bank_transfer', label: t('today.bank_transfer') },
  ];

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('members.renew')}
      subtitle={`${member.first_name} ${member.last_name || ''} · ${member.member_code}`.trim()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.close')}</Button>
          <Button type="submit" form="renew-member-form" variant="primary" size="lg" loading={saving}>
            {t('members.renew')}
          </Button>
        </>
      }
    >
      <form id="renew-member-form" onSubmit={onSubmit} className="space-y-4">
        {dupSalePrompt && (
          <div className="p-3.5 rounded-xl bg-ak-amber-tint border border-ak-line space-y-2.5">
            <div className="ak-small font-semibold text-ak-ink">{dupSalePrompt.message}</div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onClose}>
                {t('members.open_member')}
              </Button>
              <Button size="sm" variant="primary" loading={saving} onClick={onForceSell}>
                {t('members.sell_again')}
              </Button>
            </div>
          </div>
        )}

        <Field label={t('members.select_plan')} required>
          <select
            required
            value={renewPlanId}
            onChange={(e) => {
              const id = e.target.value;
              setRenewPlanId(id);
              const p = plans.find((x) => x.id === parseInt(id, 10));
              if (p) setRenewPaidAmount(String(p.price));
            }}
            className="w-full min-h-[48px] px-3.5 rounded-xl bg-ak-surface border border-ak-line text-ak-ink ak-small focus:outline-none focus:border-ak-red"
          >
            <option value="">{t('members.select_plan')}</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {money(p.price, lang)} ({p.duration_days}d)
              </option>
            ))}
          </select>
        </Field>

        <MoneyField
          label={t('members.paid_today')}
          required
          value={renewPaidAmount === '' ? '' : Number(renewPaidAmount)}
          fullAmount={finalPrice}
          presets={[500, 1000]}
          onChange={(val) => setRenewPaidAmount(val === '' ? '' : String(val))}
        />

        <MoneyField
          label={t('members.discount_label')}
          value={renewDiscountAmount === '' ? '' : Number(renewDiscountAmount)}
          presets={[100, 200, 500]}
          onChange={(val) => setRenewDiscountAmount(val === '' ? '0' : String(val))}
        />

        {renewPlanId && (
          <div className="p-3 rounded-xl bg-ak-sunken border border-ak-line space-y-1.5 ak-small tabular-nums">
            <div className="flex justify-between text-ak-muted">
              <span>{t('members.net_payable')}</span>
              <span className="text-ak-ink font-semibold">{money(finalPrice, lang)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span className="text-ak-ink">{pendingDue > 0 ? t('members.pending_balance') : t('members.paid_in_full')}</span>
              <span className={pendingDue > 0 ? 'text-[var(--ak-amber-pill-ink)]' : 'text-[var(--ak-green-pill-ink)]'}>
                {pendingDue > 0 ? money(pendingDue, lang) : t('status.paid')}
              </span>
            </div>
          </div>
        )}

        {disc > 0 && (
          <Field
            label={t('members.discount_reason')}
            value={renewDiscountReason}
            onChange={(e) => setRenewDiscountReason(e.target.value)}
          />
        )}

        {renewPlanId && pendingDue > 0 && (
          <Field
            label={t('members.due_date')}
            type="date"
            required
            value={renewPaymentDueDate}
            onChange={(e) => setRenewPaymentDueDate(e.target.value)}
          />
        )}

        <div className="space-y-1.5">
          <span className="ak-small font-semibold text-ak-ink-2 block">{t('members.payment_mode')}</span>
          <ChoiceChips options={paymentOptions} value={renewPaymentMethod} onChange={setRenewPaymentMethod} />
        </div>
      </form>
    </Sheet>
  );
}
