import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ChoiceChips, Field, Sheet } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { GymSettings } from './useGymSettings';

interface FormProps {
  open: boolean;
  s: GymSettings;
  onClose: () => void;
}

export function ReceiptSheet({ open, s, onClose }: FormProps) {
  const { t } = useTranslation();
  const [lang, setLang] = useState<'member' | 'en' | 'hi' | 'mr'>('member');
  const [footer, setFooter] = useState('');

  useEffect(() => {
    if (!open) return;
    const l = s.str('receipt_language');
    setLang(l === 'en' || l === 'hi' || l === 'mr' ? l : 'member');
    setFooter(s.str('receipt_footer'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, s.data]);

  const save = async () => {
    if (await s.save({ settings: { receipt_language: lang, receipt_footer: footer.trim() || null } }, t('set.saved', 'Saved'))) onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('set.receipt', 'Receipt & printer')}
      subtitle={t('set.printer_hint', 'Receipts print on any phone printer or 58/80 mm thermal printer from the print button.')}
    >
      <div className="space-y-3">
        <ChoiceChips
          label={t('set.receipt_lang', 'Receipt language')}
          value={lang}
          onChange={setLang}
          options={[
            { value: 'member', label: t('set.lang_member', "Member's language") },
            { value: 'en', label: 'English' },
            { value: 'hi', label: 'हिंदी' },
            { value: 'mr', label: 'मराठी' },
          ]}
        />
        <Field
          label={t('set.footer', 'Line at the bottom of receipts')}
          placeholder={t('set.footer_eg', 'e.g. Thank you! Fees once paid are not refundable.')}
          value={footer}
          maxLength={120}
          onChange={(e) => setFooter(e.target.value)}
        />
        <Button size="lg" fullWidth loading={s.saving} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}

export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { setLanguage } = useAuth();
  const pick = async (l: 'en' | 'hi' | 'mr') => {
    await setLanguage(l);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('set.language', 'App language')}
      subtitle={t('set.language_hint', 'Only for you. Each staff member picks their own.')}
    >
      <div className="grid gap-2">
        {(['mr', 'hi', 'en'] as const).map((l) => (
          <Button key={l} size="lg" variant={i18n.language === l ? 'primary' : 'secondary'} fullWidth onClick={() => pick(l)}>
            {l === 'en' ? 'English' : l === 'hi' ? 'हिंदी' : 'मराठी'}
          </Button>
        ))}
      </div>
    </Sheet>
  );
}
