export interface Plan {
  id: number;
  name: string;
  category?: string | null;
  plan_type?: string | null;
  duration_days: number;
  price: number | string;
  admission_fee?: number | string | null;
  pt_sessions_count?: number | null;
  max_freeze_days?: number | null;
  description?: string | null;
  is_active: boolean;
  member_memberships_count?: number;
}

export interface PlanDraft {
  key: string;
  name: string;
  category: string;
  plan_type: 'regular' | 'pt';
  duration_days: number;
  price: number;
  pt_sessions_count?: number;
  max_freeze_days: number;
}

/** A sensible starting set for an Indian neighbourhood gym; owners edit prices before adding. */
export const READY_PLANS: PlanDraft[] = [
  { key: 'm1', name: '1 month', category: 'monthly', plan_type: 'regular', duration_days: 30, price: 1000, max_freeze_days: 0 },
  { key: 'm3', name: '3 months', category: 'quarterly', plan_type: 'regular', duration_days: 90, price: 2700, max_freeze_days: 7 },
  { key: 'm6', name: '6 months', category: 'half_yearly', plan_type: 'regular', duration_days: 180, price: 5000, max_freeze_days: 15 },
  { key: 'm12', name: '12 months', category: 'annual', plan_type: 'regular', duration_days: 365, price: 9000, max_freeze_days: 30 },
  { key: 'couple', name: 'Couple · 1 month', category: 'family', plan_type: 'regular', duration_days: 30, price: 1800, max_freeze_days: 0 },
  {
    key: 'student',
    name: 'Student · 1 month',
    category: 'monthly',
    plan_type: 'regular',
    duration_days: 30,
    price: 800,
    max_freeze_days: 0,
  },
  {
    key: 'pt12',
    name: 'Personal training · 12 sessions',
    category: 'pt_package',
    plan_type: 'pt',
    duration_days: 30,
    price: 6000,
    pt_sessions_count: 12,
    max_freeze_days: 0,
  },
];

export const DAY_CHOICES = [30, 90, 180, 365] as const;
