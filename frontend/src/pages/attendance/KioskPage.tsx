import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Delete, LogOut } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Button, Sheet } from '../../components/ui';
import { toast } from '../../components/feedback/feedbackStore';
import { CameraScanner } from '../../features/scanner/CameraScanner';
import { CheckInResult } from './CheckInResult';
import { useCheckIn, type DeskResult } from './hooks/useCheckIn';

type WakeLockSentinelLike = { release: () => Promise<void> };

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/**
 * Tablet at the gate: members show their pass to the front camera or type their mobile number.
 * Leaving the kiosk asks for the 4-digit PIN when the owner has set one.
 */
export default function KioskPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, activeBranchId } = useAuth();
  const { scan, busy } = useCheckIn(activeBranchId, 'kiosk');
  const [digits, setDigits] = useState('');
  const [result, setResult] = useState<DeskResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [pinOpen, setPinOpen] = useState<'unlock' | 'set' | null>(null);
  const [pin, setPin] = useState('');
  const idleRef = useRef<number | null>(null);
  const canSetPin = Boolean(user?.permissions?.includes('*') || user?.permissions?.includes('settings.edit'));

  useEffect(() => {
    api
      .get<{ has_pin: boolean }>('/attendance/kiosk/status')
      .then((r) => setHasPin(r.data.has_pin))
      .catch(() => setHasPin(false));
  }, []);

  // Keep the screen awake while the kiosk is open (where the browser allows it).
  useEffect(() => {
    let lock: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } };
    const acquire = () => {
      if (document.visibilityState === 'visible' && nav.wakeLock) {
        nav.wakeLock.request('screen').then((l) => (lock = l)).catch(() => undefined);
      }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  // Clear half-typed numbers after 10 s of no taps.
  const touch = useCallback(() => {
    if (idleRef.current) window.clearTimeout(idleRef.current);
    idleRef.current = window.setTimeout(() => {
      setDigits('');
      setMessage(null);
    }, 10000);
  }, []);

  useEffect(() => () => {
    if (idleRef.current) window.clearTimeout(idleRef.current);
  }, []);

  const submit = useCallback(
    async (payload: string) => {
      if (busy || !payload) return;
      setMessage(null);
      const out = await scan(payload);
      setDigits('');
      if (out.kind === 'result') setResult(out.result);
      else setMessage(out.kind === 'error' ? out.message || t('kiosk.not_found', 'Not found. Please ask at the desk.') : null);
    },
    [busy, scan, t]
  );

  const press = (k: string) => {
    touch();
    if (k === 'del') setDigits((d) => d.slice(0, -1));
    else if (k) setDigits((d) => (d.length < 10 ? d + k : d));
  };

  const exitKiosk = () => {
    if (hasPin) setPinOpen('unlock');
    else if (canSetPin) setPinOpen('set');
    else navigate('/attendance');
  };

  const submitPin = async () => {
    try {
      if (pinOpen === 'set') {
        await api.post('/attendance/kiosk/pin', { pin });
        toast.success(t('kiosk.pin_saved', 'Kiosk PIN saved'));
      } else {
        await api.post('/attendance/kiosk/unlock', { pin });
      }
      setPinOpen(null);
      setPin('');
      navigate('/attendance');
    } catch (err) {
      setPin('');
      toast.error(errorMessage(err));
    }
  };

  const closeResult = useCallback(() => setResult(null), []);

  return (
    <div className="min-h-dvh bg-ak-chalk flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 py-3 bg-ak-surface border-b border-ak-line">
        <div className="min-w-0">
          <p className="ak-section text-ak-ink truncate">{user?.gym?.name || t('kiosk.title', 'Check-in')}</p>
          <p className="ak-small text-ak-muted">{t('kiosk.sub', 'Show your pass or type your mobile number')}</p>
        </div>
        <Button variant="ghost" size="sm" icon={<LogOut className="w-4 h-4" />} onClick={exitKiosk}>
          {t('kiosk.exit', 'Exit')}
        </Button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto p-4 grid gap-4 md:grid-cols-2 items-start">
        <section>
          {result ? (
            <CheckInResult result={result} onClose={closeResult} kiosk autoCloseMs={4000} />
          ) : (
            <CameraScanner
              open
              inline
              facingMode="user"
              onClose={() => undefined}
              onCode={submit}
              hint={t('kiosk.hint', 'Hold your pass in front of the camera')}
            />
          )}
        </section>

        <section className="ak-card p-4 space-y-3">
          <div
            className="h-16 rounded-2xl bg-ak-sunken flex items-center justify-center text-3xl font-extrabold tracking-[0.2em] text-ak-ink"
            aria-live="polite"
          >
            {digits || <span className="text-ak-muted text-lg tracking-normal font-semibold">{t('kiosk.mobile', 'Mobile number')}</span>}
          </div>
          {message && <p className="ak-body font-semibold text-ak-danger text-center">{message}</p>}
          <div className="grid grid-cols-3 gap-2">
            {KEYS.map((k, i) =>
              k === '' ? (
                <span key={i} />
              ) : (
                <button
                  key={i}
                  type="button"
                  onClick={() => press(k)}
                  className="h-16 rounded-2xl bg-ak-surface border border-ak-line text-2xl font-bold text-ak-ink active:bg-ak-sunken flex items-center justify-center"
                  aria-label={k === 'del' ? t('kiosk.delete', 'Delete') : k}
                >
                  {k === 'del' ? <Delete className="w-6 h-6" aria-hidden="true" /> : k}
                </button>
              )
            )}
          </div>
          <Button size="lg" fullWidth disabled={digits.length < 4} loading={busy} onClick={() => submit(digits)}>
            {t('kiosk.check_in', 'Check in')}
          </Button>
        </section>
      </main>

      <Sheet
        open={pinOpen !== null}
        onClose={() => {
          setPinOpen(null);
          setPin('');
        }}
        title={pinOpen === 'set' ? t('kiosk.set_pin', 'Set a 4-digit kiosk PIN') : t('kiosk.enter_pin', 'Enter kiosk PIN')}
        subtitle={pinOpen === 'set' ? t('kiosk.set_pin_sub', 'Staff will need it to leave the kiosk screen.') : undefined}
        footer={
          <Button fullWidth disabled={pin.length !== 4} onClick={submitPin}>
            {pinOpen === 'set' ? t('kiosk.save_exit', 'Save and exit') : t('kiosk.unlock', 'Unlock')}
          </Button>
        }
      >
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          type="password"
          autoComplete="off"
          autoFocus
          className="w-full text-center text-2xl tracking-[0.5em]"
          aria-label={t('kiosk.pin', 'PIN')}
        />
        {pinOpen === 'set' && (
          <button type="button" className="mt-3 ak-small text-ak-muted underline" onClick={() => navigate('/attendance')}>
            {t('kiosk.skip_pin', 'Exit without a PIN')}
          </button>
        )}
      </Sheet>
    </div>
  );
}
