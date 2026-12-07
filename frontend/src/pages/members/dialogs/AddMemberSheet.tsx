import { useTranslation } from 'react-i18next';
import { BookUser } from 'lucide-react';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../../components/ui';
import { money } from '../../../lib/formatters';
import type { UseAddMemberReturn } from '../hooks/useMembers';
import type { MembershipPlan } from '../types';
import { VoiceButton } from '../../../features/help/VoiceButton';

interface AddMemberSheetProps {
  form: UseAddMemberReturn;
  plans: MembershipPlan[];
  trainers: any[];
  onOpenDuplicate: (memberId: number) => void;
}

export default function AddMemberSheet({ form, plans, trainers, onOpenDuplicate }: AddMemberSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const selectedPlan = form.planId ? plans.find((x) => x.id === parseInt(form.planId, 10)) : undefined;
  const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
  const disc = parseFloat(form.discountAmount || '0') || 0;
  const finalPrice = Math.max(0, basePrice - disc);
  const paid = parseFloat(form.paidAmount || '0') || 0;
  const pendingDue = Math.max(0, finalPrice - paid);

  const paymentOptions = [
    { value: 'cash', label: t('today.cash') },
    { value: 'upi', label: t('today.upi') },
    { value: 'card', label: t('today.card') },
    { value: 'bank_transfer', label: t('today.bank_transfer') },
  ];

  const genderOptions = [
    { value: 'male', label: t('members.gender_male') },
    { value: 'female', label: t('members.gender_female') },
    { value: 'other', label: t('members.gender_other') },
  ];

  return (
    <Sheet
      open={form.modalOpen}
      onClose={() => form.setModalOpen(false)}
      title={t('members.add_btn')}
      footer={
        <>
          <Button variant="ghost" onClick={() => form.setModalOpen(false)} disabled={form.saving}>
            {t('common.close')}
          </Button>
          <Button type="submit" form="add-member-form" variant="primary" size="lg" loading={form.saving}>
            {t('members.save_member')}
          </Button>
        </>
      }
    >
      <form id="add-member-form" onSubmit={form.handleCreateMember} className="space-y-4">
        {form.error && (
          <div role="alert" className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
            {form.error}
          </div>
        )}

        {form.contactPickerNotice && (
          <div className="p-3 rounded-xl bg-ak-amber-tint border border-ak-line ak-small text-[var(--ak-amber-pill-ink)]">
            {form.contactPickerNotice}
          </div>
        )}

        {form.duplicateMember && (
          <div className="p-3.5 rounded-xl bg-ak-amber-tint border border-ak-line space-y-2.5">
            <div className="ak-small font-semibold text-ak-ink">
              {t('members.dup_phone_title')} · {form.duplicateMember.first_name || form.duplicateMember.name} ({form.duplicateMember.member_code})
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => onOpenDuplicate(form.duplicateMember!.id)}>
                {t('members.open_member')}
              </Button>
              <Button size="sm" variant="ghost" loading={form.saving} onClick={() => void form.submitMember(true)}>
                {t('members.add_family')}
              </Button>
            </div>
          </div>
        )}

        {form.matchedLead && (
          <div className="p-3 rounded-xl bg-ak-green-tint border border-ak-line ak-small text-[var(--ak-green-pill-ink)]">
            {t('members.lead_matched', { name: form.matchedLead.name })}
          </div>
        )}

        <div className="space-y-2">
          <Field
            label={t('members.phone_label')}
            type="tel"
            inputMode="tel"
            required
            value={form.phone}
            placeholder="98200 12345"
            onChange={(e) => {
              form.setPhone(e.target.value);
              form.setDuplicateMember(null);
              form.setMatchedLead(null);
            }}
            onBlur={form.handlePhoneBlur}
            suffix={
              <button
                type="button"
                onClick={form.handleChooseContact}
                className="min-h-[36px] px-2.5 rounded-lg bg-ak-sunken text-ak-ink ak-tiny font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <BookUser className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('members.choose_contact')}</span>
              </button>
            }
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field
            label={t('members.first_name_label')}
            required
            value={form.firstName}
            placeholder={t('ui.aarav', 'Aarav')}
            onChange={(e) => form.setFirstName(e.target.value)}
            suffix={<VoiceButton onText={(s) => { const [f, ...rest] = s.split(' '); form.setFirstName(f); if (rest.length) form.setLastName(rest.join(' ')); }} />}
          />
          <Field
            label={t('members.last_name_label')}
            value={form.lastName}
            placeholder={t('ui.sharma', 'Sharma')}
            onChange={(e) => form.setLastName(e.target.value)}
          />
        </div>

        <Field label={t('members.optional_plan')}>
          <select
            value={form.planId}
            onChange={(e) => {
              const id = e.target.value;
              form.setPlanId(id);
              const p = plans.find((x) => x.id === parseInt(id, 10));
              if (p) form.setPaidAmount(String(p.price));
            }}
            className="w-full min-h-[48px] px-3.5 rounded-xl bg-ak-surface border border-ak-line text-ak-ink ak-small focus:outline-none focus:border-ak-red"
          >
            <option value="">{t('members.no_plan_later')}</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {money(p.price, lang)} ({p.duration_days}d)
              </option>
            ))}
          </select>
        </Field>

        {form.planId && (
          <div className="p-3.5 rounded-2xl bg-ak-sunken border border-ak-line space-y-3.5">
            <MoneyField
              label={t('members.paid_today')}
              value={form.paidAmount === '' ? '' : Number(form.paidAmount)}
              fullAmount={finalPrice}
              presets={[500, 1000]}
              onChange={(val) => form.setPaidAmount(val === '' ? '' : String(val))}
            />

            <MoneyField
              label={t('members.discount_label')}
              value={form.discountAmount === '' ? '' : Number(form.discountAmount)}
              presets={[100, 200, 500]}
              onChange={(val) => form.setDiscountAmount(val === '' ? '0' : String(val))}
            />

            <div className="p-3 rounded-xl bg-ak-surface border border-ak-line space-y-1.5 ak-small tabular-nums">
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

            {disc > 0 && (
              <Field
                label={t('members.discount_reason')}
                value={form.discountReason}
                onChange={(e) => form.setDiscountReason(e.target.value)}
              />
            )}

            {pendingDue > 0 && (
              <Field
                label={t('members.due_date')}
                type="date"
                required
                value={form.paymentDueDate}
                onChange={(e) => form.setPaymentDueDate(e.target.value)}
              />
            )}

            <div className="space-y-1.5">
              <span className="ak-small font-semibold text-ak-ink-2 block">{t('members.payment_mode')}</span>
              <ChoiceChips
                options={paymentOptions}
                value={form.paymentMethod}
                onChange={form.setPaymentMethod}
              />
            </div>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => form.setShowMoreOptions(!form.showMoreOptions)}
            className="min-h-[44px] ak-small font-semibold text-ak-ink-2 hover:text-ak-ink cursor-pointer"
          >
            {form.showMoreOptions ? t('members.less_options') : t('members.more_options')}
          </button>

          {form.showMoreOptions && (
            <div className="space-y-3 pt-2">
              <Field
                label={t('members.email')}
                type="email"
                value={form.email}
                placeholder="aarav@gmail.com"
                onChange={(e) => form.setEmail(e.target.value)}
              />
              <div className="space-y-1.5">
                <span className="ak-small font-semibold text-ak-ink-2 block">{t('members.gender')}</span>
                <ChoiceChips options={genderOptions} value={form.gender} onChange={form.setGender} />
              </div>
              <Field label={t('members.assigned_trainer')}>
                <select
                  value={form.assignedTrainerId}
                  onChange={(e) => form.setAssignedTrainerId(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-ak-surface border border-ak-line text-ak-ink ak-small focus:outline-none focus:border-ak-red"
                >
                  <option value="">—</option>
                  {trainers.map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.name}</option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </div>
      </form>
    </Sheet>
  );
}
