import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

interface UiModeContextValue {
  simpleMode: boolean;
  setSimpleMode: (next: boolean) => void;
  toggleSimpleMode: () => void;
}

const CONTEXT_KEY = '__akhada_ui_mode_context__';
const globalStore = globalThis as unknown as Record<string, React.Context<UiModeContextValue | null> | undefined>;
const UiModeContext = (globalStore[CONTEXT_KEY] ??= createContext<UiModeContextValue | null>(null));

function storageKeyFor(userId?: number | null): string {
  return `gym_ui_mode:${userId ?? 'guest'}`;
}

function readCachedUserId(): number | null {
  try {
    const raw = localStorage.getItem('gym_cached_user') || sessionStorage.getItem('gym_cached_user');
    const parsed = raw ? (JSON.parse(raw) as { id?: number }) : null;
    return typeof parsed?.id === 'number' ? parsed.id : null;
  } catch {
    return null;
  }
}

function readSimpleMode(userId?: number | null): boolean {
  try {
    const raw = localStorage.getItem(storageKeyFor(userId));
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function writeSimpleMode(userId: number | null, next: boolean): void {
  try {
    localStorage.setItem(storageKeyFor(userId), next ? '1' : '0');
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const fallbackListeners = new Set<() => void>();

export const UiModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [simpleMode, setSimpleModeState] = useState<boolean>(() => readSimpleMode(userId));

  useEffect(() => {
    setSimpleModeState(readSimpleMode(userId));
  }, [userId]);

  const setSimpleMode = useCallback(
    (next: boolean) => {
      setSimpleModeState(next);
      writeSimpleMode(userId, next);
      fallbackListeners.forEach((fn) => fn());
    },
    [userId],
  );

  const toggleSimpleMode = useCallback(() => {
    setSimpleMode(!simpleMode);
  }, [setSimpleMode, simpleMode]);

  return (
    <UiModeContext.Provider value={{ simpleMode, setSimpleMode, toggleSimpleMode }}>
      {children}
    </UiModeContext.Provider>
  );
};

export function useUiMode(): UiModeContextValue {
  const ctx = useContext(UiModeContext);
  const [fallbackMode, setFallbackMode] = useState<boolean>(() => readSimpleMode(readCachedUserId()));

  useEffect(() => {
    const sync = () => setFallbackMode(readSimpleMode(readCachedUserId()));
    fallbackListeners.add(sync);
    return () => { fallbackListeners.delete(sync); };
  }, []);

  if (ctx) return ctx;

  const setSimpleMode = (next: boolean) => {
    writeSimpleMode(readCachedUserId(), next);
    setFallbackMode(next);
    fallbackListeners.forEach((fn) => fn());
  };

  return {
    simpleMode: fallbackMode,
    setSimpleMode,
    toggleSimpleMode: () => setSimpleMode(!fallbackMode),
  };
}
