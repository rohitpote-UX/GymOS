export type Stage = 'due' | 'new' | 'contacted' | 'trial_booked' | 'converted' | 'lost';

export interface Enquiry {
  id: number;
  name: string;
  phone: string;
  source: string;
  fitness_goal?: string | null;
  status: Exclude<Stage, 'due'>;
  followup_date?: string | null;
  trial_date?: string | null;
  lost_reason?: string | null;
  notes?: string | null;
  converted_member_id?: number | null;
  assigned_staff?: { id: number; name: string } | null;
  followups?: Array<{ id: number; type: string; summary: string; followup_date: string; user?: { name: string } | null }>;
}

export interface Pipeline {
  total?: number;
  new?: number;
  contacted?: number;
  trial_booked?: number;
  converted?: number;
  lost?: number;
  due_today?: number;
}

export const SOURCES = ['walk_in', 'phone_enquiry', 'instagram', 'google', 'referral', 'website', 'other'] as const;
export const GOALS = ['weight_loss', 'muscle_gain', 'general_fitness', 'personal_training', 'other'] as const;
export const LOST_REASONS = ['too_expensive', 'joined_another_gym', 'distance_location', 'timing_issue', 'no_response', 'other'] as const;

/** Local yyyy-mm-dd, n days from today. */
export function dayFromToday(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole days from today to a yyyy-mm-dd date (negative = past). */
export function daysUntil(date?: string | null): number | null {
  if (!date) return null;
  const today = new Date(dayFromToday(0)).getTime();
  return Math.round((new Date(date.slice(0, 10)).getTime() - today) / 86_400_000);
}
