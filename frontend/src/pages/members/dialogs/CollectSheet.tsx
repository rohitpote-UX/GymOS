import type React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../../components/ui';
import { money } from '../../../lib/formatters';
import type { MemberDetail } from '../types';

interface CollectSheetProps {
  member: MemberDetail;
  collectAmount: string;
  setCollectAmount: (v: string) => void;
  collectMethod: string;
  setCollectMethod: (v: string) => void;
  collectNotes: string;
  setCollectNotes: (v: string) => void;
  collectingPayment: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function CollectSheet({
  member, collectAmount, setCollectAmount, collectMethod, setCollectMethod,
  collectNotes, setCollectNotes, collectingPayment, onClose, onSubmit,
}: CollectSheetProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const totalDue = Number(member.due_breakdown?.total ?? member.outstanding_balance ?? 0);
  const paying = parseFloat(collectAmount || '0') || 0;
  const remaining = Math.max(0, totalDue - paying);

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
      title={t('members.take_fee')}
      subtitle={`${member.first_name} ${member.last_name || ''} · ${member.member_code}`.trim()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={collectingPayment}>{t('common.close')}</Button>
          <Button
            type="submit"
            form="collect-member-form"
            variant="primary"
            size="lg"
            loading={collectingPayment}
            disabled={!collectAmount || paying <= 0}
          >
            {t('members.take_fee')}
          </Button>
        </>
      }
    >
      <form id="collect-member-form" onSubmit={onSubmit} className="space-y-4">
        <div className="p-3 rounded-xl bg-ak-amber-tint border border-ak-line flex items-center justify-between">
          <span className="ak-small font-semibold text-ak-ink">{t('members.filter_due')}</span>
          <span className="ak-title font-bold text-[var(--ak-amber-pill-ink)] tabular-nums">
            {money(totalDue, lang)}
          </span>
        </div>

        <MoneyField
          label={t('members.paid_today')}
          required
          max={totalDue > 0 ? totalDue : undefined}
          fullAmount={totalDue}
          presets={[500, 1000]}
          value={collectAmount === '' ? '' : Number(collectAmount)}
          onChange={(val) => setCollectAmount(val === '' ? '' : String(val))}
        />

        <div className="p-3 rounded-xl bg-ak-sunken border border-ak-line flex items-center justify-between ak-small tabular-nums">
          <span className="text-ak-muted">{t('members.pending_balance')}</span>
          <span className="font-bold text-ak-ink">{money(remaining, lang)}</span>
        </div>

        <div className="space-y-1.5">
          <span className="ak-small font-semibold text-ak-ink-2 block">{t('members.payment_mode')}</span>
          <ChoiceChips options={paymentOptions} value={collectMethod} onChange={setCollectMethod} />
        </div>

        <Field
          label={t('common.notes', 'Notes')}
          value={collectNotes}
          onChange={(e) => setCollectNotes(e.target.value)}
        />
      </form>
    </Sheet>
  );
}
