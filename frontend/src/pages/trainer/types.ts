export interface TrainerMetrics {
  assigned_members_count: number;
  today_sessions_count: number;
  completed_sessions_month: number;
  session_earnings_month: number;
}

export interface AssignedMember {
  id: number;
  member_code: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  joined_date: string;
  primary_branch?: { id: number; name: string };
  active_membership?: { id: number; end_date: string; plan?: { name: string } };
}

export interface PtSessionItem {
  id: number;
  member_id: number;
  session_date: string;
  start_time?: string | null;
  scheduled_at: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  trainer_notes?: string | null;
  /** PT package sessions still left (null when the member has no package). */
  sessions_left?: number | null;
  trainer?: { id: number; name: string } | null;
  member?: {
    id: number;
    first_name: string;
    last_name: string;
    member_code: string;
    phone: string;
  };
}
