import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Card, Field } from '../../components/ui';
import { money } from '../../lib/formatters';
import { upiLink } from '../../lib/upi';
import type { CounterMemberDetail, CounterSelection } from './types';

interface UpiQrProps {
  upiId: string;
  payeeName: string;
  amount: number;
  member: CounterMemberDetail;
  action: CounterSelection;
  utrLast4: string;
  setUtrLast4: (val: string) => void;
  submitting: boolean;
  onConfirm: () => void;
}

export default function UpiQr({
  upiId,
  payeeName,
  amount,
  member,
  action,
  utrLast4,
  setUtrLast4,
  submitting,
  onConfirm,
}: UpiQrProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const note = `${member.member_code} ${action.kind === 'renew' ? 'Renewal' : action.kind === 'new' ? 'Plan' : 'Fee'}`.slice(0, 40);
  const qrValue = upiLink({
    pa: upiId,
    pn: payeeName,
    am: amount,
    tn: note,
  });

  return (
    <div className="space-y-4">
      <Card padding="lg" className="flex flex-col items-center text-center gap-4">
        <div>
          <div className="ak-small font-semibold text-ak-muted">{payeeName}</div>
          <div className="ak-display text-ak-ink tabular-nums mt-0.5">
            {money(amount, lang)}
          </div>
          <div className="ak-tiny text-ak-muted font-mono mt-0.5">{upiId}</div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-ak-line inline-block">
          <QRCodeSVG
            value={qrValue}
            size={248}
            level="H"
            includeMargin={false}
          />
        </div>

        <p className="ak-body font-semibold text-ak-ink max-w-xs">
          {t('counter.upi_check_bank')}
        </p>
      </Card>

      <Field
        label={t('counter.utr_last4')}
        type="text"
        inputMode="numeric"
        maxLength={12}
        placeholder="e.g. 4829"
        value={utrLast4}
        onChange={(e) => setUtrLast4(e.target.value)}
      />

      <Button
        variant="primary"
        size="lg"
        fullWidth
        loading={submitting}
        disabled={submitting}
        onClick={onConfirm}
        className="min-h-[54px] ak-title"
      >
        {t('counter.money_received')}
      </Button>
    </div>
  );
}
