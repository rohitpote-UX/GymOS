export type ToastType = 'success' | 'error' | 'info' | 'undo';

export interface ToastItem {
  id: string;
  type: ToastType;
  text: string;
  onUndo?: () => void | Promise<void>;
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ActiveConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

type StateListener = (state: { toasts: ToastItem[]; confirm: ActiveConfirm | null }) => void;

const listeners = new Set<StateListener>();
let toasts: ToastItem[] = [];
const timers = new Map<string, number>();
let activeConfirm: ActiveConfirm | null = null;
const confirmQueue: ActiveConfirm[] = [];

function notify() {
  const snapshot = { toasts: [...toasts], confirm: activeConfirm };
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeFeedback(fn: StateListener): () => void {
  listeners.add(fn);
  fn({ toasts: [...toasts], confirm: activeConfirm });
  return () => listeners.delete(fn);
}

export function dismissToast(id: string): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
  toasts = toasts.filter((t) => t.id !== id);
  notify();
}

function pushToast(type: ToastType, text: string, ms: number | null, onUndo?: () => void | Promise<void>): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  if (toasts.length >= 2) {
    const oldest = toasts[0];
    if (oldest) dismissToast(oldest.id);
  }
  toasts = [...toasts, { id, type, text, onUndo }];
  notify();

  if (ms !== null && ms > 0 && typeof window !== 'undefined') {
    const handle = window.setTimeout(() => dismissToast(id), ms);
    timers.set(id, handle);
  }

  return id;
}

export const toast = {
  success: (text: string) => pushToast('success', text, 4000),
  error: (text: string) => pushToast('error', text, null),
  info: (text: string) => pushToast('info', text, 4000),
  undo: (text: string, onUndo: () => void | Promise<void>, ms = 6000) =>
    pushToast('undo', text, ms, onUndo),
};

export function confirmSheet(options: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const entry: ActiveConfirm = { ...options, resolve };
    if (!activeConfirm) {
      activeConfirm = entry;
      notify();
    } else {
      confirmQueue.push(entry);
    }
  });
}

export function resolveConfirmSheet(value: boolean): void {
  if (!activeConfirm) return;
  const current = activeConfirm;
  activeConfirm = confirmQueue.shift() || null;
  notify();
  current.resolve(value);
}
