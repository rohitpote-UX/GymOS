export interface TrainerMetrics {
  assigned_members_count: number;
  completed_sessions_this_month: number;
  scheduled_sessions_today: number;
  total_pt_earnings: number;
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
  scheduled_at: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes?: string;
  member?: {
    id: number;
    first_name: string;
    last_name: string;
    member_code: string;
    phone: string;
  };
}
