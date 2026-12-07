import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { useAuth } from '../../context/AuthContext';

export interface GymSettingsData {
  gym: { name: string; legal_name?: string | null; email?: string | null; phone?: string | null; currency: string };
  settings: Record<string, unknown>;
  branding: Record<string, unknown>;
  has_logo?: boolean;
}

export type SettingsPatch = {
  name?: string;
  legal_name?: string | null;
  email?: string | null;
  phone?: string | null;
  currency?: string;
  settings?: Record<string, unknown>;
  branding?: Record<string, unknown>;
};

/** Loads /settings once; each small form saves only its own keys (the server merges). */
export function useGymSettings() {
  const { refreshMe } = useAuth();
  const [data, setData] = useState<GymSettingsData | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get<GymSettingsData>('/settings');
      setData(res.data);
    } catch {
      setData(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (patch: SettingsPatch, okText: string): Promise<boolean> => {
    setSaving(true);
    try {
      await api.put('/settings', patch);
      toast.success(okText);
      await load();
      refreshMe();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const str = (key: string) => {
    const v = data?.settings?.[key];
    return typeof v === 'string' ? v : '';
  };

  return { data, saving, save, reload: load, str };
}

export type GymSettings = ReturnType<typeof useGymSettings>;
