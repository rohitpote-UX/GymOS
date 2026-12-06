import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { AssignedMember, PtSessionItem, TrainerMetrics } from './types';

export interface EnrichedMember extends AssignedMember {
  has_workout?: boolean;
  has_diet?: boolean;
  plan_ends_on?: string | null;
  last_visit?: string | null;
  days_absent?: number | null;
  last_weight?: number | null;
  weight_change_30d?: number | null;
}

export function useTrainer(initialTrainerFilter: number | 'all' = 'all') {
  const { user } = useAuth();
  const isOwnerOrManager =
    user?.role === 'gym_owner' || user?.role === 'branch_manager' || user?.role === 'super_admin';

  const [trainerFilter, setTrainerFilter] = useState<number | 'all'>(initialTrainerFilter);
  const [metrics, setMetrics] = useState<TrainerMetrics | null>(null);
  const [trainerInfo, setTrainerInfo] = useState<{
    id: number;
    name: string;
    session_rate?: number;
    commission_percent?: number;
  } | null>(null);
  const [members, setMembers] = useState<EnrichedMember[]>([]);
  const [sessions, setSessions] = useState<PtSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const portalParams = isOwnerOrManager
        ? trainerFilter === 'all'
          ? { all: 1 }
          : { trainer_id: trainerFilter }
        : undefined;

      const [dashRes, memRes, sessRes] = await Promise.all([
        api.get('/trainer-portal/dashboard', { params: portalParams }),
        api.get('/trainer-portal/members', { params: portalParams }).catch(() => ({ data: { members: [] } })),
        api.get('/trainer-portal/sessions', { params: portalParams }).catch(() => ({ data: { sessions: [] } })),
      ]);

      const rawMembers = memRes.data?.members?.data ?? memRes.data?.members ?? memRes.data?.data ?? memRes.data;
      const rawSessions = sessRes.data?.sessions?.data ?? sessRes.data?.sessions ?? sessRes.data?.data ?? sessRes.data;

      setTrainerInfo(dashRes.data?.trainer || null);
      setMetrics(dashRes.data?.metrics || null);
      setMembers(Array.isArray(rawMembers) ? rawMembers : []);
      setSessions(Array.isArray(rawSessions) ? rawSessions : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isOwnerOrManager, trainerFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    isOwnerOrManager,
    trainerFilter,
    setTrainerFilter,
    trainerInfo,
    metrics,
    members,
    sessions,
    loading,
    error,
    refresh: load,
  };
}
