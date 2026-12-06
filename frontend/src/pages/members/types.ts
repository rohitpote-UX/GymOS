export interface MembershipPlan {
  id: number;
  name: string;
  duration_days: number;
  price: number;
}

export type MemberFilterKey = 'all' | 'due' | 'ending' | 'expired' | 'absent' | 'new' | 'frozen';

export interface MemberCounts {
  all: number;
  due: number;
  ending: number;
  expired: number;
  absent: number;
  new: number;
  frozen: number;
}

export interface MemberListItem {
  id: number;
  member_code: string;
  name: string;
  first_name: string;
  last_name?: string | null;
  phone: string;
  photo_url?: string | null;
  status: 'active' | 'inactive' | 'expired' | 'frozen';
  joined_date?: string | null;
  plan_name?: string | null;
  plan_start_date?: string | null;
  plan_end_date?: string | null;
  days_left: number;
  valid_today: boolean;
  due: number;
  outstanding_balance: number;
  last_visit?: string | null;
  trainer_name?: string | null;
  branch_name?: string | null;
}

export interface MemberDetail {
  id: number;
  member_code: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone: string;
  gender?: string | null;
  status: 'active' | 'inactive' | 'expired' | 'frozen';
  joined_date?: string | null;
  photo_url?: string | null;
  photo_data?: string | null;
  total_fees_billed?: number | string;
  total_fees_paid?: number | string;
  outstanding_balance?: number | string;
  days_left?: number;
  valid_today?: boolean;
  payments_total?: number;
  due_breakdown?: {
    membership: number;
    store: number;
    total: number;
    credit: number;
  };
  trainer?: { id: number; name: string; specialization?: string; phone?: string } | null;
  primary_branch?: { id: number; name: string; code?: string } | null;
  active_membership?: {
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    freeze_days_used?: number;
    plan?: { id: number; name: string; max_freeze_days?: number };
  } | null;
  current_membership?: {
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    freeze_days_used?: number;
    plan?: { id: number; name: string; max_freeze_days?: number };
  } | null;
  memberships?: Array<{
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    total_price: number;
    final_price: number;
    price_paid: number;
    balance_due: number;
    plan?: { id?: number; name: string; max_freeze_days?: number };
    freezes?: Array<{ id: number; freeze_date: string; unfreeze_date?: string; days: number; reason: string }>;
  }>;
  payments?: Array<{
    id: number;
    receipt_number: string;
    amount: number;
    type: string;
    payment_method: string;
    payment_date: string;
    collector?: { id: number; name: string } | null;
  }>;
  invoices?: Array<{
    id: number;
    invoice_number?: string;
    balance_due: number | string;
    total_amount: number | string;
  }>;
  attendance?: Array<{
    id: number;
    check_in_at: string;
    check_out_at?: string | null;
    method: string;
    branch?: { id: number; name: string } | null;
  }>;
  ledger?: Array<{
    id: number;
    transaction_date: string;
    type: string;
    description: string;
    debit: number;
    credit: number;
    running_balance: number;
  }>;
  pt_sessions?: Array<{
    id: number;
    scheduled_at: string;
    status: string;
    trainer?: { id: number; name: string } | null;
  }>;
  pos_orders?: Array<{
    id: number;
    order_number: string;
    order_date: string;
    total_amount: number | string;
    paid_amount: number | string;
    balance_due: number | string;
    payment_method: string;
    status: string;
    items?: Array<{
      id: number;
      product?: { name: string; brand?: string };
      quantity: number;
      unit_price: number | string;
      total_amount: number | string;
    }>;
  }>;
}

export type ProfileTabKey = 'overview' | 'payments' | 'attendance' | 'fitness';

export interface DuplicatePhoneCandidate {
  id: number;
  member_code?: string;
  first_name?: string | null;
  last_name?: string | null;
  name?: string;
  phone?: string;
}
