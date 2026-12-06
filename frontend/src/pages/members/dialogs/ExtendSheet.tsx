import { useTranslation } from 'react-i18next';
import { Button, Field, Sheet } from '../../../components/ui';
import type { MemberDetail } from '../types';

interface ExtendSheetProps {
  member: MemberDetail;
  extendDays: number;
  setExtendDays: (days: number) => void;
  extendReason: string;
  setExtendReason: (reason: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function ExtendSheet({
  member, extendDays, setExtendDays, extendReason, setExtendReason, saving, onClose, onConfirm,
}: ExtendSheetProps) {
  const { t } = useTranslation();
  const target = member.current_membership || member.active_membership;
  if (!target) return null;

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('members.extend')}
      subtitle={`${member.first_name} ${member.last_name || ''}`.trim()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>{t('common.close')}</Button>
          <Button variant="primary" size="lg" loading={saving} onClick={() => onConfirm(target.id)}>
            {t('members.extend')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label={t('members.modal_extend_days')}
          type="number"
          min={1}
          max={365}
          required
          value={extendDays}
          onChange={(e) => setExtendDays(parseInt(e.target.value, 10) || 1)}
        />
        <Field
          label={t('members.modal_reason')}
          required
          value={extendReason}
          onChange={(e) => setExtendReason(e.target.value)}
        />
      </div>
    </Sheet>
  );
}
