import { useTranslation } from 'react-i18next';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../../components/ui';
import type { MemberDetail } from '../types';

interface CancelSheetProps {
  member: MemberDetail;
  cancelReason: string;
  setCancelReason: (reason: string) => void;
  refundAmount: string;
  setRefundAmount: (amount: string) => void;
  refundMode: string;
  setRefundMode: (mode: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function CancelSheet({
  member, cancelReason, setCancelReason, refundAmount, setRefundAmount, refundMode, setRefundMode,
  saving, onClose, onConfirm,
}: CancelSheetProps) {
  const { t } = useTranslation();
  const target = member.current_membership || member.active_membership;
  if (!target) return null;

  const refundModes = [
    { value: 'cash', label: t('today.cash') },
    { value: 'upi', label: t('today.upi') },
    { value: 'bank_transfer', label: t('today.bank_transfer') },
  ];

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('members.cancel_plan')}
      subtitle={`${member.first_name} ${member.last_name || ''}`.trim()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.close')}</Button>
          <Button variant="danger" size="lg" loading={saving} onClick={() => onConfirm(target.id)}>
            {t('members.cancel_plan')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label={t('members.modal_reason')}
          required
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
        <MoneyField
          label={t('members.modal_refund_amount')}
          value={refundAmount === '' ? '' : Number(refundAmount)}
          presets={[500, 1000]}
          onChange={(v) => setRefundAmount(v === '' ? '0' : String(v))}
        />
        <div className="space-y-1.5">
          <span className="ak-small font-semibold text-ak-ink-2 block">{t('members.modal_refund_mode')}</span>
          <ChoiceChips options={refundModes} value={refundMode} onChange={setRefundMode} />
        </div>
      </div>
    </Sheet>
  );
}
