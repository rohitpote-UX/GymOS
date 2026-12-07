import { useCallback, useEffect, useRef, useState } from 'react';

export type ScannerStatus = 'idle' | 'starting' | 'scanning' | 'denied' | 'insecure' | 'unsupported' | 'error';

interface Options {
  /** Called once per detected code (the same code is ignored for `dedupeMs`). */
  onCode: (code: string) => void;
  facingMode?: 'environment' | 'user';
  dedupeMs?: number;
  active?: boolean;
  /** Extra formats, e.g. product barcodes (ean_13). The jsQR fallback reads QR only. */
  formats?: string[];
}

type Detector = { detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };
type JsQr = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

const FRAME_MS = 125; // ~8 fps is plenty for a QR held still and kind to cheap phones
const MAX_WIDTH = 640;

/**
 * Phone-camera QR scanner.
 * Uses the browser's BarcodeDetector when it exists, otherwise loads jsQR on demand
 * (only on screens that scan), so the rest of the app stays light.
 */
export function useQrScanner({ onCode, facingMode = 'environment', dedupeMs = 3000, active = true, formats }: Options) {
  const formatsKey = (formats ?? ['qr_code']).join(',');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastRef = useRef<{ code: string; at: number } | null>(null);
  const onCodeRef = useRef(onCode);
  const [status, setStatus] = useState<ScannerStatus>('idle');
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);

  onCodeRef.current = onCode;

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setTorchOn(false);
  }, []);

  const emit = useCallback(
    (code: string) => {
      const now = Date.now();
      const last = lastRef.current;
      if (last && last.code === code && now - last.at < dedupeMs) return;
      lastRef.current = { code, at: now };
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(40);
      onCodeRef.current(code);
    },
    [dedupeMs]
  );

  const start = useCallback(async () => {
    stop();
    if (typeof window === 'undefined') return;
    if (!window.isSecureContext) {
      setStatus('insecure');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return;
    }

    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stop();
        return;
      }
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      await video.play().catch(() => undefined);

      const track = stream.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      setTorchAvailable(Boolean(caps.torch));

      let detector: Detector | null = null;
      let jsQr: JsQr | null = null;
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      if (BD) {
        try {
          detector = new BD({ formats: formatsKey.split(',') });
        } catch {
          detector = null;
        }
      }
      if (!detector) {
        const mod = await import('jsqr');
        jsQr = (mod.default ?? mod) as unknown as JsQr;
      }

      setStatus('scanning');

      const tick = async () => {
        const v = videoRef.current;
        if (!v || !streamRef.current) return;
        try {
          if (v.readyState >= 2 && v.videoWidth > 0) {
            if (detector) {
              const found = await detector.detect(v);
              if (found[0]?.rawValue) emit(found[0].rawValue);
            } else if (jsQr) {
              const canvas = canvasRef.current ?? (canvasRef.current = document.createElement('canvas'));
              const scale = Math.min(1, MAX_WIDTH / v.videoWidth);
              canvas.width = Math.round(v.videoWidth * scale);
              canvas.height = Math.round(v.videoHeight * scale);
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const hit = jsQr(img.data, img.width, img.height);
                if (hit?.data) emit(hit.data);
              }
            }
          }
        } catch {
          // a single bad frame is fine; keep scanning
        }
        timerRef.current = window.setTimeout(tick, FRAME_MS);
      };
      tick();
    } catch (err) {
      const name = (err as { name?: string })?.name;
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
      stop();
    }
  }, [emit, facingMode, stop, formatsKey]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchAvailable(false);
    }
  }, [torchOn]);

  // Start/stop with `active`, and pause the camera while the tab is hidden.
  useEffect(() => {
    if (!active) {
      stop();
      setStatus('idle');
      return undefined;
    }
    start();
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [active, start, stop]);

  return { videoRef, status, retry: start, torchAvailable, torchOn, toggleTorch };
}
