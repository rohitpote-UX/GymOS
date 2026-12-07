import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CameraOff, Flashlight, Keyboard, X } from 'lucide-react';
import { Button, IconButton } from '../../components/ui';
import { useQrScanner } from './useQrScanner';

export interface CameraScannerProps {
  open: boolean;
  onClose: () => void;
  /** Receives each scanned code (same code ignored for 3 s). */
  onCode: (code: string) => void;
  /** Called when staff type a code by hand instead. */
  onManual?: (code: string) => void;
  facingMode?: 'environment' | 'user';
  /** Show inline (kiosk) instead of a full-screen overlay. */
  inline?: boolean;
  hint?: string;
  /** Barcode formats for BarcodeDetector; defaults to QR only. */
  formats?: string[];
}

export function CameraScanner({ open, onClose, onCode, onManual, facingMode = 'environment', inline = false, hint, formats }: CameraScannerProps) {
  const { t } = useTranslation();
  const [manual, setManual] = useState('');
  const [showManual, setShowManual] = useState(false);
  const { videoRef, status, retry, torchAvailable, torchOn, toggleTorch } = useQrScanner({
    onCode,
    facingMode,
    active: open,
    formats,
  });

  if (!open) return null;

  const problem =
    status === 'denied'
      ? t('scanner.denied', 'Camera permission was refused. Allow the camera for this app in the phone settings, then try again.')
      : status === 'insecure'
        ? t('scanner.insecure', 'The camera needs a secure link. Ask the owner to open the app with https.')
        : status === 'unsupported'
          ? t('scanner.unsupported', 'This browser cannot use the camera. Type the member code instead.')
          : status === 'error'
            ? t('scanner.error', 'The camera could not start. Close other apps using it and try again.')
            : null;

  const body = (
    <div className={['relative w-full overflow-hidden bg-black', inline ? 'rounded-[1.25rem] aspect-[4/3]' : 'flex-1'].join(' ')}>
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted playsInline />

      {!problem && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <div className="w-[62%] max-w-[300px] aspect-square rounded-[1.5rem] border-[3px] border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        </div>
      )}

      {problem && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center bg-black/85">
          <CameraOff className="w-10 h-10 text-white" aria-hidden="true" />
          <p className="ak-body text-white max-w-sm">{problem}</p>
          {status !== 'insecure' && status !== 'unsupported' && (
            <Button variant="secondary" onClick={retry}>{t('scanner.retry', 'Try again')}</Button>
          )}
        </div>
      )}

      {!problem && (
        <div className="absolute bottom-0 inset-x-0 p-4 flex items-center justify-center gap-3 bg-black/50">
          <span className="ak-small font-semibold text-white">
            {hint || t('scanner.hint', "Point at the member's pass")}
          </span>
        </div>
      )}
    </div>
  );

  const controls = (
    <div className="flex items-center justify-between gap-2 p-3">
      {onManual ? (
        <Button variant="ghost" icon={<Keyboard className="w-4 h-4" />} onClick={() => setShowManual((v) => !v)}>
          {t('scanner.type_code', 'Type code')}
        </Button>
      ) : <span />}
      {torchAvailable && (
        <IconButton
          label={t('scanner.torch', 'Torch')}
          icon={<Flashlight className={['w-5 h-5', torchOn ? 'text-ak-amber' : ''].join(' ')} />}
          variant="surface"
          onClick={toggleTorch}
        />
      )}
    </div>
  );

  const manualForm = showManual && onManual && (
    <form
      className="flex gap-2 px-3 pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (manual.trim()) {
          onManual(manual.trim());
          setManual('');
          setShowManual(false);
        }
      }}
    >
      <input
        value={manual}
        onChange={(e) => setManual(e.target.value)}
        placeholder={t('scanner.code_placeholder', 'Member code or mobile')}
        className="flex-1 min-w-0"
        autoFocus
        inputMode="text"
      />
      <Button type="submit">{t('scanner.go', 'Go')}</Button>
    </form>
  );

  if (inline) {
    return (
      <div className="space-y-2">
        {body}
        {controls}
        {manualForm}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] bg-ak-chalk flex flex-col" role="dialog" aria-modal="true" aria-label={t('scanner.title', 'Scan pass')}>
      <div className="flex items-center justify-between p-3 border-b border-ak-line bg-ak-surface">
        <span className="ak-section text-ak-ink">{t('scanner.title', 'Scan pass')}</span>
        <IconButton label={t('common.close', 'Close')} icon={<X className="w-5 h-5" />} variant="ghost" onClick={onClose} />
      </div>
      {body}
      <div className="bg-ak-surface border-t border-ak-line">
        {controls}
        {manualForm}
      </div>
    </div>
  );
}
