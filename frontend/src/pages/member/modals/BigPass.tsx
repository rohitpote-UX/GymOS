import React from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Sheet } from '../../../components/ui';

interface Props {
  open: boolean;
  onClose: () => void;
  qrValue: string;
  memberCode?: string;
}

export const BigPass: React.FC<Props> = ({ open, onClose, qrValue, memberCode }) => {
  const { t } = useTranslation();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('member_app.tab_pass', 'Pass')}
      subtitle={t('member_app.show_at_desk', 'Show this at the desk')}
      footer={
        <Button fullWidth variant="secondary" onClick={onClose}>
          {t('common.close', 'Close')}
        </Button>
      }
    >
      <div className="text-center space-y-4 py-2">
        <div className="inline-block p-4 rounded-2xl bg-white border border-ak-line">
          <QRCodeSVG value={qrValue} size={230} level="H" includeMargin={false} />
        </div>
        {memberCode && (
          <p className="font-mono text-2xl font-bold text-ak-red tabular-nums tracking-normal">
            {memberCode}
          </p>
        )}
        <p className="ak-small text-ak-muted">
          {t('member_app.show_at_desk', 'Show this at the desk')}
        </p>
      </div>
    </Sheet>
  );
};

export default BigPass;
