import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, PhoneOff, SkipForward } from 'lucide-react';
import { Button, Sheet } from '../../components/ui';

export type ReminderResultKind = 'confirmed' | 'skipped' | 'wrong_number' | 'later';

interface Props {
  open: boolean;
  memberName?: string;
  submitting: boolean;
  onClose: () => void;
  onResult: (result: ReminderResultKind) => void;
}

export const ReminderConfirmSheet: React.FC<Props> = ({
  open,
  memberName,
  submitting,
  onClose,
  onResult,
}) => {
  const { t } = useTranslation();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('reminders.did_you_send', 'Did you send it?')}
      subtitle={memberName}
    >
      <div className="space-y-2.5">
        <Button
          size="lg"
          fullWidth
          loading={submitting}
          onClick={() => onResult('confirmed')}
          icon={<Check className="w-5 h-5" />}
        >
          {t('reminders.yes_sent', 'Yes, sent')}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          disabled={submitting}
          onClick={() => onResult('skipped')}
          icon={<SkipForward className="w-4 h-4" />}
        >
          {t('reminders.no_skip', 'No, skip')}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          disabled={submitting}
          onClick={() => onResult('later')}
          icon={<Clock className="w-4 h-4" />}
        >
          {t('reminders.later', 'Later')}
        </Button>
        <Button
          variant="danger"
          fullWidth
          disabled={submitting}
          onClick={() => onResult('wrong_number')}
          icon={<PhoneOff className="w-4 h-4" />}
        >
          {t('reminders.wrong_number', 'Wrong number')}
        </Button>
      </div>
    </Sheet>
  );
};

export default ReminderConfirmSheet;
