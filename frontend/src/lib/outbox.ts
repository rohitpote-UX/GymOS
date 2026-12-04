import axios from 'axios';
import api, { isNetworkError, errorMessage, branchStore, tokenStore } from '../api/client';
import { toast } from '../components/feedback/feedbackStore';

export interface OutboxSession {
  gymId: number | null;
  userId: number | null;
  branchId: number | null;
}

export interface OutboxItem {
  id: string; // client_uuid
  url: string;
  method: 'POST';
  body: Record<string, unknown>;
  label: string;
  gymId: number;
  userId: number;
  branchId: number | null;
  createdAt: string;
  attempts: number;
  lastError?: string;
  error?: string; // legacy UI alias kept synchronized with lastError
  failed?: boolean;
  nextRetryAt?: number;
}

const LEGACY_OUTBOX_KEY = 'gym_outbox_queue';
const MAX_ATTEMPTS = 5;
const LEGACY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

type Listener = (items: OutboxItem[], isSyncing: boolean) => void;
type PanelListener = (open: boolean) => void;

const listeners = new Set<Listener>();
const panelListeners = new Set<PanelListener>();
let isSyncing = false;
let isPanelOpen = false;
let currentSession: OutboxSession = { gymId: null, userId: null, branchId: null };
let legacyMigrated = false;

function resolveStorageKey(session: OutboxSession = currentSession): string | null {
  if (!session.gymId || !session.userId) return null;
  return `gym_outbox:${session.gymId}:${session.userId}`;
}

function isAllowedQueueUrl(url: string): boolean {
  const clean = url.split('?')[0].replace(/\/+$/, '');
  return (
    clean === '/attendance/check-in' ||
    clean === '/payments' ||
    /^\/pending-payments\/\d+\/collect$/.test(clean) ||
    clean === '/members'
  );
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOutboxItems(): OutboxItem[] {
  const key = resolveStorageKey();
  if (!key) return [];
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function saveOutboxItems(items: OutboxItem[], keyOverride?: string): void {
  const key = keyOverride || resolveStorageKey();
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // storage full
  }
  notify();
}

function notify(): void {
  const items = getOutboxItems();
  listeners.forEach((fn) => fn(items, isSyncing));
}

export function setOutboxSession(session: OutboxSession): void {
  currentSession = session;
  notify();
}

export function migrateLegacyOutboxOnStartup(loggedInSession: OutboxSession | null): void {
  if (legacyMigrated || typeof localStorage === 'undefined') return;
  legacyMigrated = true;

  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LEGACY_OUTBOX_KEY);
    if (!raw) return;
    localStorage.removeItem(LEGACY_OUTBOX_KEY);
  } catch {
    return;
  }

  if (!loggedInSession?.gymId || !loggedInSession?.userId) {
    console.warn('[outbox] Dropped legacy gym_outbox_queue on startup because no user session is active.');
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn('[outbox] Dropped corrupt legacy gym_outbox_queue.');
    return;
  }

  if (!Array.isArray(parsed) || parsed.length === 0) return;

  const targetKey = resolveStorageKey(loggedInSession);
  if (!targetKey) return;

  const now = Date.now();
  const kept: OutboxItem[] = [];
  let droppedCount = 0;

  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') {
      droppedCount++;
      continue;
    }
    const item = entry as Partial<OutboxItem>;
    const createdMs = item.createdAt ? Date.parse(item.createdAt) : NaN;
    const isFresh = Number.isFinite(createdMs) && now - createdMs <= LEGACY_MAX_AGE_MS && now - createdMs >= -60000;
    if (!isFresh || typeof item.url !== 'string' || !isAllowedQueueUrl(item.url) || !item.id || !item.body) {
      droppedCount++;
      continue;
    }

    kept.push({
      id: String(item.id),
      url: item.url,
      method: 'POST',
      body: item.body,
      label: String(item.label || item.url),
      gymId: loggedInSession.gymId,
      userId: loggedInSession.userId,
      branchId: typeof item.branchId === 'number' ? item.branchId : loggedInSession.branchId,
      createdAt: item.createdAt!,
      attempts: typeof item.attempts === 'number' ? item.attempts : 0,
      lastError: item.lastError || item.error,
      error: item.lastError || item.error,
      failed: Boolean(item.failed || item.lastError || item.error),
    });
  }

  if (droppedCount > 0) {
    console.warn(`[outbox] Dropped ${droppedCount} legacy outbox item(s) older than 24h or unsupported.`);
  }

  if (kept.length > 0) {
    let existing: OutboxItem[] = [];
    try {
      existing = JSON.parse(localStorage.getItem(targetKey) || '[]');
    } catch {
      existing = [];
    }
    const existingIds = new Set(existing.map((i) => i.id));
    const merged = [...existing, ...kept.filter((k) => !existingIds.has(k.id))];
    saveOutboxItems(merged, targetKey);
  }
}

export function subscribeOutbox(fn: Listener): () => void {
  listeners.add(fn);
  fn(getOutboxItems(), isSyncing);
  return () => listeners.delete(fn);
}

export function openOutboxPanel(): void {
  isPanelOpen = true;
  panelListeners.forEach((fn) => fn(true));
}

export function closeOutboxPanel(): void {
  isPanelOpen = false;
  panelListeners.forEach((fn) => fn(false));
}

export function subscribeOutboxPanel(fn: PanelListener): () => void {
  panelListeners.add(fn);
  fn(isPanelOpen);
  return () => panelListeners.delete(fn);
}

export function discardOutboxItem(id: string): void {
  const filtered = getOutboxItems().filter((item) => item.id !== id);
  saveOutboxItems(filtered);
}

/**
 * Submit an action immediately if online, or queue into per-user offline outbox if offline (allowlisted endpoints only).
 */
export async function submitWithOutbox<T = unknown>(
  url: string,
  body: Record<string, unknown>,
  label: string
): Promise<{ data?: T; queued?: boolean }> {
  const clientUuid = (body.client_uuid as string) || generateUuid();
  const payload = { ...body, client_uuid: clientUuid };

  try {
    const res = await api.post<T>(url, payload);
    return { data: res.data };
  } catch (err) {
    if (!isNetworkError(err)) {
      throw err;
    }

    if (!isAllowedQueueUrl(url)) {
      throw err;
    }

    const { gymId, userId, branchId } = currentSession;
    if (!gymId || !userId || !tokenStore.get()) {
      throw err;
    }

    const items = getOutboxItems();
    if (!items.some((i) => i.id === clientUuid)) {
      const resolvedBranch =
        typeof body.branch_id === 'number'
          ? body.branch_id
          : branchId ?? branchStore.get();

      items.push({
        id: clientUuid,
        url,
        method: 'POST',
        body: payload,
        label,
        gymId,
        userId,
        branchId: resolvedBranch,
        createdAt: new Date().toISOString(),
        attempts: 0,
      });
      saveOutboxItems(items);
    }

    return { queued: true };
  }
}

function getHttpStatus(err: unknown): number | undefined {
  return axios.isAxiosError(err) ? err.response?.status : undefined;
}

/**
 * Sync pending outbox items matching the active logged-in user and gym.
 */
export async function syncOutbox(onlyId?: string): Promise<number> {
  if (isSyncing || !navigator.onLine || !tokenStore.get()) return 0;
  const activeGymId = currentSession.gymId;
  const activeUserId = currentSession.userId;
  const activeKey = resolveStorageKey();
  if (!activeGymId || !activeUserId || !activeKey) return 0;

  isSyncing = true;
  notify();

  let syncedCount = 0;
  const now = Date.now();

  try {
    const items = getOutboxItems();
    for (const item of items) {
      if (onlyId && item.id !== onlyId) continue;
      if (item.gymId !== activeGymId || item.userId !== activeUserId) continue;
      if (item.failed) continue;
      if (!onlyId && item.nextRetryAt && item.nextRetryAt > now) continue;

      try {
        await api.post(item.url, item.body, {
          headers: item.branchId ? { 'X-Branch-ID': String(item.branchId) } : undefined,
        });
        const remaining = getOutboxItems().filter((i) => i.id !== item.id);
        saveOutboxItems(remaining, activeKey);
        syncedCount++;
      } catch (err: unknown) {
        const status = getHttpStatus(err);
        const msg = errorMessage(err);
        const attempts = (item.attempts || 0) + 1;
        const isTransient =
          isNetworkError(err) || status === 408 || status === 429 || (status !== undefined && status >= 500);

        if (isTransient) {
          const exhausted = attempts >= MAX_ATTEMPTS;
          const backoffMs = Math.min(60000, 2000 * Math.pow(2, attempts - 1));
          const updated = getOutboxItems().map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  attempts,
                  lastError: msg,
                  error: msg,
                  failed: exhausted,
                  nextRetryAt: exhausted ? undefined : Date.now() + backoffMs,
                }
              : i
          );
          saveOutboxItems(updated, activeKey);

          if (isNetworkError(err)) {
            break;
          }
        } else {
          // 4xx (except 408/429): permanent rejection, stop retrying and notify clearly
          const updated = getOutboxItems().map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  attempts,
                  lastError: msg,
                  error: msg,
                  failed: true,
                  nextRetryAt: undefined,
                }
              : i
          );
          saveOutboxItems(updated, activeKey);
          toast.error(`${item.label}: ${msg}`);
        }
      }
    }
  } finally {
    isSyncing = false;
    notify();
  }

  return syncedCount;
}

export async function retryOutboxItem(id: string): Promise<number> {
  const activeKey = resolveStorageKey();
  if (!activeKey) return 0;

  const updated = getOutboxItems().map((i) =>
    i.id === id
      ? {
          ...i,
          failed: false,
          lastError: undefined,
          error: undefined,
          nextRetryAt: undefined,
        }
      : i
  );
  saveOutboxItems(updated, activeKey);
  return syncOutbox(id);
}

// Auto sync when browser comes online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void syncOutbox();
  });
}
