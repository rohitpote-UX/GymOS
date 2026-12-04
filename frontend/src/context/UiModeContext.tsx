import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

interface UiModeContextValue {
  simpleMode: boolean;
  setSimpleMode: (next: boolean) => void;
  toggleSimpleMode: () => void;
}

const UiModeContext = createContext<UiModeContextValue | null>(null);

function storageKeyFor(userId?: number | null): string {
  return `gym_ui_mode:${userId ?? 'guest'}`;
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
      try {
        localStorage.setItem(storageKeyFor(userId), next ? '1' : '0');
      } catch {
        // Ignore storage quota errors cleanly
      }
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
  if (!ctx) {
    throw new Error('useUiMode must be used within a UiModeProvider');
  }
  return ctx;
}
