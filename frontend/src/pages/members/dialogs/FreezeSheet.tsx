import { useTranslation } from 'react-i18next';
import { Button, Field, Sheet } from '../../../components/ui';
import type { MemberDetail } from '../types';

interface FreezeSheetProps {
  member: MemberDetail;
  freezeDays: number;
  setFreezeDays: (days: number) => void;
  freezeReason: string;
  setFreezeReason: (reason: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function FreezeSheet({
  member, freezeDays, setFreezeDays, freezeReason, setFreezeReason, saving, onClose, onConfirm,
}: FreezeSheetProps) {
  const { t } = useTranslation();
  const target = member.current_membership || member.active_membership;
  if (!target) return null;

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('members.freeze')}
      subtitle={`${member.first_name} ${member.last_name || ''}`.trim()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.close')}</Button>
          <Button variant="primary" size="lg" loading={saving} onClick={() => onConfirm(target.id)}>
            {t('members.freeze')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label={t('members.freeze_days')}
          type="number"
          min={1}
          max={180}
          required
          value={freezeDays}
          onChange={(e) => setFreezeDays(parseInt(e.target.value, 10) || 1)}
        />
        <Field
          label={t('members.freeze_reason')}
          required
          value={freezeReason}
          onChange={(e) => setFreezeReason(e.target.value)}
        />
      </div>
    </Sheet>
  );
}
