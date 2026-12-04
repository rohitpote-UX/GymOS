export interface MembershipPlan {
  id: number;
  name: string;
  duration_days: number;
  price: number;
}

export interface Member {
  id: number;
  member_code: string;
  first_name: string;
  last_name?: string;
  email?: string;
  phone: string;
  gender?: string;
  status: 'active' | 'inactive' | 'expired' | 'frozen';
  joined_date?: string;
  photo_data?: string;
  photo_url?: string | null;
  total_fees_billed?: number | string;
  total_fees_paid?: number | string;
  outstanding_balance?: number | string;
  assigned_trainer_id?: number;
  trainer?: { id: number; name: string; specialization?: string; phone?: string };
  primary_branch?: {
    id: number;
    name: string;
  };
  active_membership?: {
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    category?: string;
    freeze_days_used?: number;
    plan: {
      id: number;
      name: string;
      max_freeze_days?: number;
    };
  };
}

export interface MemberDetail extends Member {
  memberships?: Array<{
    id: number;
    start_date: string;
    end_date: string;
    status: string;
    total_price: number;
    final_price: number;
    price_paid: number;
    balance_due: number;
    plan?: { name: string; max_freeze_days?: number };
    freezes?: Array<{ id: number; freeze_date: string; unfreeze_date?: string; days: number; reason: string }>;
  }>;
  payments?: Array<{
    id: number;
    receipt_number: string;
    amount: number;
    type: string;
    payment_method: string;
    payment_date: string;
  }>;
  attendance?: Array<{
    id: number;
    check_in_at: string;
    check_out_at?: string;
    method: string;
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
      product: { name: string; brand?: string };
      quantity: number;
      unit_price: number | string;
      total_amount: number | string;
    }>;
  }>;
}

export type DrawerTab = 'profile' | 'memberships' | 'ledger' | 'attendance' | 'store' | 'qr';
