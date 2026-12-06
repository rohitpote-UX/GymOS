import { useTranslation } from 'react-i18next';
import { Button, ListRow, Sheet } from '../../../components/ui';
import { normalizePhoneNumber, phoneDisplay } from '../../../lib/formatters';

interface PhonePickerSheetProps {
  modal: { name: string; numbers: string[] };
  onClose: () => void;
  onSelectNumber: (name: string, num: string) => void;
}

export default function PhonePickerSheet({ modal, onClose, onSelectNumber }: PhonePickerSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('members.select_phone_number')}
      subtitle={modal.name || undefined}
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="ak-small text-ak-muted">{t('members.select_phone_desc')}</p>
        <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
          {modal.numbers.map((num, idx) => {
            const clean = normalizePhoneNumber(num);
            return (
              <ListRow
                key={idx}
                divided
                chevron
                title={<span className="tabular-nums">{phoneDisplay(clean) || num}</span>}
                subtitle={clean !== num ? num : undefined}
                onClick={() => onSelectNumber(modal.name, num)}
              />
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
