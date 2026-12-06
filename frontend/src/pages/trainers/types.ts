export interface Trainer {
  id: number;
  name: string;
  email: string;
  phone: string;
  specialization?: string;
  bio?: string;
  base_salary: number | string;
  commission_percent: number | string;
  pt_session_rate: number | string;
  active_clients_count?: number;
  completed_sessions_this_month?: number;
}

export interface PtSession {
  id: number;
  session_date: string;
  start_time?: string;
  duration_minutes: number;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  trainer_notes?: string;
  client_feedback?: string;
  completed_at?: string;
  member?: { id: number; member_code: string; first_name: string; last_name: string; phone: string };
  trainer?: { id: number; name: string };
}

export interface StaffLeave {
  id: number;
  leave_type: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  user?: { id: number; name: string; role: string };
}

export interface PayoutReportRow {
  trainer_id: number;
  trainer_name: string;
  base_salary: number;
  completed_sessions_count: number;
  session_rate: number;
  pt_session_earnings: number;
  total_monthly_payout: number;
}
