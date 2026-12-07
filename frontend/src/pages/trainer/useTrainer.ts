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

/** Trainer home data. Owners and managers see the whole team, or one trainer when filtered. */
export function useTrainer() {
  const { user } = useAuth();
  const isOwnerOrManager = user?.role === 'gym_owner' || user?.role === 'branch_manager' || user?.role === 'super_admin';

  const [trainerFilter, setTrainerFilter] = useState<number | 'all'>('all');
  const [metrics, setMetrics] = useState<TrainerMetrics | null>(null);
  const [trainers, setTrainers] = useState<Array<{ id: number; name: string }>>([]);
  const [members, setMembers] = useState<EnrichedMember[]>([]);
  const [todaySessions, setTodaySessions] = useState<PtSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = isOwnerOrManager ? (trainerFilter === 'all' ? { all: 1 } : { trainer_id: trainerFilter }) : undefined;

      const [dashRes, memRes] = await Promise.all([
        api.get('/trainer-portal/dashboard', { params }),
        api.get('/trainer-portal/members', { params }).catch(() => ({ data: { members: [] } })),
      ]);

      const rawMembers = memRes.data?.members?.data ?? memRes.data?.members ?? [];
      setMetrics(dashRes.data?.metrics || null);
      setTrainers(Array.isArray(dashRes.data?.trainers) ? dashRes.data.trainers : []);
      setTodaySessions(Array.isArray(dashRes.data?.today_sessions) ? dashRes.data.today_sessions : []);
      setMembers(Array.isArray(rawMembers) ? rawMembers : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isOwnerOrManager, trainerFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return { isOwnerOrManager, trainerFilter, setTrainerFilter, trainers, metrics, members, todaySessions, loading, error, refresh: load };
}
