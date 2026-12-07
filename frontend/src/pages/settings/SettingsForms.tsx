import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { upiLink } from '../../lib/upi';
import type { GymSettings } from './useGymSettings';

interface FormProps {
  open: boolean;
  s: GymSettings;
  onClose: () => void;
}

const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function GymDetailsSheet({ open, s, onClose }: FormProps) {
  const { t } = useTranslation();
  const { refreshMe } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    name: '',
    phone: '',
    email: '',
    legal_name: '',
    tagline: '',
    primary: '#0f172a',
    accent: '#10b981',
    currency: 'INR',
  });

  useEffect(() => {
    if (!open || !s.data) return;
    const g = s.data.gym;
    setF({
      name: g.name ?? '',
      phone: g.phone ?? '',
      email: g.email ?? '',
      legal_name: g.legal_name ?? '',
      tagline: String(s.data.branding?.tagline ?? ''),
      primary: String(s.data.branding?.primary_color ?? '#0f172a'),
      accent: String(s.data.branding?.accent_color ?? '#10b981'),
      currency: g.currency || 'INR',
    });
  }, [open, s.data]);

  const uploadLogo = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api.post('/settings/logo', { image: reader.result as string });
        toast.success(t('set.logo_saved', 'Logo saved'));
        refreshMe();
        s.reload();
      } catch (err) {
        toast.error(errorMessage(err));
      }
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    const ok = await s.save(
      {
        name: f.name.trim(),
        phone: f.phone.trim() || null,
        email: f.email.trim() || null,
        legal_name: f.legal_name.trim() || null,
        currency: f.currency,
        branding: { tagline: f.tagline.trim(), primary_color: f.primary, accent_color: f.accent },
      },
      t('set.saved', 'Saved'),
    );
    if (ok) onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('set.gym_details', 'Gym details')}>
      <div className="space-y-3">
        <Field label={t('set.gym_name', 'Gym name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field
          label={t('set.gym_phone', 'Gym phone')}
          inputMode="tel"
          value={f.phone}
          onChange={(e) => setF({ ...f, phone: e.target.value })}
        />
        <Field
          label={t('set.gym_email', 'Email (optional)')}
          type="email"
          value={f.email}
          onChange={(e) => setF({ ...f, email: e.target.value })}
        />
        <Field
          label={t('set.tagline', 'Short line under the name (optional)')}
          value={f.tagline}
          onChange={(e) => setF({ ...f, tagline: e.target.value })}
        />
        <details className="rounded-2xl border border-ak-line px-3 py-2">
          <summary className="ak-small font-semibold text-ak-ink-2 cursor-pointer min-h-9 flex items-center">
            {t('stock.more_details', 'More details')}
          </summary>
          <div className="space-y-3 pt-2">
            <Field
              label={t('set.legal_name', 'Name on bills (optional)')}
              value={f.legal_name}
              onChange={(e) => setF({ ...f, legal_name: e.target.value })}
            />
            <div className="grid grid-cols-3 gap-2">
              <Field
                label={t('set.colour_main', 'Main colour')}
                type="color"
                value={f.primary}
                onChange={(e) => setF({ ...f, primary: e.target.value })}
              />
              <Field
                label={t('set.colour_accent', 'Second colour')}
                type="color"
                value={f.accent}
                onChange={(e) => setF({ ...f, accent: e.target.value })}
              />
              <Field
                label={t('set.currency', 'Currency')}
                value={f.currency}
                onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase().slice(0, 3) })}
              />
            </div>
          </div>
        </details>
        <Button variant="secondary" fullWidth onClick={() => fileRef.current?.click()}>
          {s.data?.has_logo ? t('set.change_logo', 'Change logo') : t('set.add_logo', 'Add logo')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => uploadLogo(e.target.files?.[0])}
        />
        <Button size="lg" fullWidth loading={s.saving} disabled={f.name.trim().length < 2} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}

export function UpiSheet({ open, s, onClose }: FormProps) {
  const { t } = useTranslation();
  const [id, setId] = useState('');
  const [payee, setPayee] = useState('');

  useEffect(() => {
    if (!open) return;
    setId(s.str('upi_id'));
    setPayee(s.str('upi_payee_name'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, s.data]);

  const valid = id.trim() === '' || UPI_RE.test(id.trim());
  const save = async () => {
    if (await s.save({ settings: { upi_id: id.trim() || null, upi_payee_name: payee.trim() || null } }, t('set.saved', 'Saved'))) onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('set.upi', 'UPI for payments')}
      subtitle={t('set.upi_hint', 'Members scan a QR with the amount already filled.')}
    >
      <div className="space-y-3">
        <Field
          label={t('set.upi_id', 'UPI ID')}
          placeholder="mygym@okaxis"
          value={id}
          onChange={(e) => setId(e.target.value.trim())}
          error={valid ? undefined : t('set.upi_bad', 'This does not look like a UPI ID')}
        />
        <Field label={t('set.upi_name', 'Name shown in the UPI app')} value={payee} onChange={(e) => setPayee(e.target.value)} />
        {valid && id.trim() && (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-ak-line bg-white p-4">
            <QRCodeSVG value={upiLink({ pa: id.trim(), pn: payee || 'Gym', am: 1, tn: 'Test' })} size={150} />
            <p className="ak-small text-ak-muted text-center">
              {t('set.upi_test', 'Scan with your own phone. It should ask for ₹1 to this UPI ID.')}
            </p>
          </div>
        )}
        <Button size="lg" fullWidth loading={s.saving} disabled={!valid} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}

export function GstSheet({ open, s, onClose }: FormProps) {
  const { t } = useTranslation();
  const [on, setOn] = useState(false);
  const [gstin, setGstin] = useState('');
  const [rate, setRate] = useState(18);
  const [inclusive, setInclusive] = useState(true);
  const [sac, setSac] = useState('');
  const [prefix, setPrefix] = useState('INV-');

  useEffect(() => {
    if (!open || !s.data) return;
    const st = s.data.settings || {};
    setOn(Boolean(st.gst_enabled));
    setGstin(s.str('gstin'));
    setRate(Number(st.gst_rate ?? st.tax_rate ?? 18) || 0);
    setInclusive(st.gst_inclusive !== undefined ? Boolean(st.gst_inclusive) : true);
    setSac(s.str('sac_code'));
    setPrefix(s.str('invoice_prefix') || 'INV-');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, s.data]);

  const validGstin = !on || gstin === '' || GSTIN_RE.test(gstin);
  const save = async () => {
    const ok = await s.save(
      {
        settings: {
          gst_enabled: on,
          gstin: gstin || null,
          gst_rate: rate,
          tax_rate: on ? rate : null,
          gst_inclusive: inclusive,
          sac_code: sac.trim() || null,
          invoice_prefix: prefix.trim() || 'INV-',
        },
      },
      t('set.saved', 'Saved'),
    );
    if (ok) onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('set.gst', 'GST & bills')}>
      <div className="space-y-3">
        <ChoiceChips
          label={t('set.gst_on', 'Do you charge GST?')}
          value={on ? 'yes' : 'no'}
          onChange={(v) => setOn(v === 'yes')}
          options={[
            { value: 'no', label: t('set.no', 'No') },
            { value: 'yes', label: t('set.yes', 'Yes') },
          ]}
        />
        {on && (
          <>
            <Field
              label="GSTIN"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 15))}
              error={validGstin ? undefined : t('set.gstin_bad', 'GSTIN should be 15 letters/numbers, like 27ABCDE1234F1Z5')}
            />
            <ChoiceChips
              label={t('set.gst_rate', 'GST rate')}
              value={rate}
              onChange={setRate}
              options={[5, 12, 18, 28].map((n) => ({ value: n, label: `${n}%` }))}
            />
            <ChoiceChips
              label={t('set.gst_price', 'Plan price')}
              value={inclusive ? 'in' : 'out'}
              onChange={(v) => setInclusive(v === 'in')}
              options={[
                { value: 'in', label: t('set.gst_included', 'Includes GST') },
                { value: 'out', label: t('set.gst_added', 'GST added on top') },
              ]}
            />
            <Field label={t('set.sac', 'SAC code (optional)')} value={sac} onChange={(e) => setSac(e.target.value)} />
          </>
        )}
        <Field
          label={t('set.bill_prefix', 'Bill number starts with')}
          value={prefix}
          onChange={(e) => setPrefix(e.target.value.slice(0, 10))}
        />
        <Button size="lg" fullWidth loading={s.saving} disabled={!validGstin} onClick={save}>
          {t('stock.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}
