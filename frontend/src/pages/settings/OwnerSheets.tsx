import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet, SkeletonRow, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface ModuleInfo {
  key: string;
  name: string;
  description: string;
  is_core: boolean;
}

/** Turn whole parts of the app on or off (e.g. Shop, Enquiries). */
export function ModulesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { refreshMe } = useAuth();
  const [all, setAll] = useState<ModuleInfo[] | null>(null);
  const [entitled, setEntitled] = useState<string[]>([]);
  const [active, setActive] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAll(null);
    api
      .get('/settings/modules')
      .then((res) => {
        setAll(Object.values(res.data.all_modules || {}) as ModuleInfo[]);
        setEntitled(res.data.entitled_modules || []);
        setActive(res.data.active_modules || []);
      })
      .catch(() => setAll([]));
  }, [open]);

  const save = async () => {
    setBusy(true);
    try {
      const res = await api.put('/settings/modules', { modules: active });
      setActive(res.data.active_modules || active);
      toast.success(t('set.saved', 'Saved'));
      refreshMe();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('set.modules', 'Parts of the app')}
      subtitle={t('set.modules_hint', 'Hide what your gym does not use. Nothing is deleted.')}
    >
      {all === null ? (
        <SkeletonRow />
      ) : (
        <div className="space-y-2">
          {all.map((m) => {
            const allowed = entitled.includes(m.key);
            const on = active.includes(m.key);
            return (
              <label
                key={m.key}
                className={`flex items-start gap-3 rounded-2xl border border-ak-line p-3 ${allowed && !m.is_core ? 'cursor-pointer' : 'opacity-70'}`}
              >
                <input
                  type="checkbox"
                  className="w-5 h-5 rounded mt-0.5 shrink-0"
                  checked={m.is_core || on}
                  disabled={m.is_core || !allowed}
                  onChange={(e) => setActive(e.target.checked ? [...active, m.key] : active.filter((k) => k !== m.key))}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="ak-body font-semibold text-ak-ink">{m.name}</span>
                    {m.is_core && <StatusPill status="frozen" label={t('set.always_on', 'Always on')} />}
                  </span>
                  <span className="block ak-tiny text-ak-muted">{m.description}</span>
                  {!allowed && (
                    <Link to="/billing" className="ak-tiny font-semibold text-ak-red underline">
                      {t('set.upgrade', 'Needs a bigger plan')}
                    </Link>
                  )}
                </span>
              </label>
            );
          })}
          <Button size="lg" fullWidth loading={busy} onClick={save}>
            {t('stock.save', 'Save')}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

interface OnlineState {
  enabled: boolean;
  key_id_masked: string | null;
  has_secret: boolean;
  has_webhook_secret: boolean;
  webhook_url: string;
}

/** Owner's own Razorpay account so members can pay online. Keys are never shown back. */
export function OnlinePaymentsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [state, setState] = useState<OnlineState | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [keyId, setKeyId] = useState('');
  const [secret, setSecret] = useState('');
  const [hook, setHook] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setKeyId('');
    setSecret('');
    setHook('');
    api
      .get<OnlineState>('/settings/online-payments')
      .then((res) => {
        setState(res.data);
        setEnabled(Boolean(res.data.enabled));
      })
      .catch(() => setState(null));
  }, [open]);

  const save = async () => {
    setBusy(true);
    try {
      const res = await api.put<OnlineState>('/settings/online-payments', {
        razorpay_key_id: keyId,
        razorpay_key_secret: secret,
        razorpay_webhook_secret: hook,
        online_payments_enabled: enabled,
      });
      setState(res.data);
      setKeyId('');
      setSecret('');
      setHook('');
      toast.success(t('set.saved', 'Saved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    try {
      const res = await api.post<{ ok: boolean; message: string }>('/settings/online-payments/test');
      if (res.data.ok) toast.success(res.data.message);
      else toast.error(res.data.message);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('set.online', 'Online payments')}
      subtitle={t('set.online_hint', 'Members pay from their phone. Money goes to your Razorpay account.')}
    >
      <div className="space-y-3">
        <ChoiceChips
          label={t('set.online', 'Online payments')}
          value={enabled ? 'on' : 'off'}
          onChange={(v) => setEnabled(v === 'on')}
          options={[
            { value: 'off', label: t('set.off', 'Off') },
            { value: 'on', label: t('set.on', 'On') },
          ]}
        />
        <Field
          label={t('set.key_id', 'Razorpay key ID')}
          placeholder={state?.key_id_masked ?? 'rzp_live_…'}
          value={keyId}
          onChange={(e) => setKeyId(e.target.value.trim())}
          autoComplete="off"
        />
        <Field
          label={t('set.key_secret', 'Razorpay key secret')}
          type="password"
          placeholder={state?.has_secret ? t('set.saved_hidden', 'Saved (hidden)') : ''}
          value={secret}
          onChange={(e) => setSecret(e.target.value.trim())}
          autoComplete="new-password"
        />
        <Field
          label={t('set.webhook_secret', 'Webhook secret')}
          type="password"
          placeholder={state?.has_webhook_secret ? t('set.saved_hidden', 'Saved (hidden)') : ''}
          value={hook}
          onChange={(e) => setHook(e.target.value.trim())}
          autoComplete="new-password"
        />
        {state?.webhook_url && (
          <div className="rounded-2xl bg-ak-sunken p-3 space-y-1">
            <p className="ak-tiny text-ak-muted">{t('set.webhook_url', 'Paste this webhook link in Razorpay')}</p>
            <p className="ak-small text-ak-ink break-all">{state.webhook_url}</p>
            <button
              type="button"
              className="ak-small font-semibold text-ak-red underline cursor-pointer min-h-9"
              onClick={() =>
                navigator.clipboard?.writeText(state.webhook_url).then(() => toast.success(t('enq.link_copied', 'Link copied')))
              }
            >
              {t('enq.copy', 'Copy')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={test} disabled={!state?.key_id_masked}>
            {t('set.test', 'Test connection')}
          </Button>
          <Button loading={busy} onClick={save}>
            {t('stock.save', 'Save')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
