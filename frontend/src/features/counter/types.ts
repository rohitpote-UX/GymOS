export type CounterStep = 'who' | 'what' | 'pay' | 'upi' | 'success';
export type CounterActionKind = 'due' | 'renew' | 'new' | 'other';
export type PaymentMode = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque';
export type CounterQueryMode = 'due' | 'renew' | 'new' | 'any';

export interface CounterMemberSummary {
  id: number;
  member_code: string;
  name?: string;
  first_name: string;
  last_name?: string | null;
  phone: string;
  language?: string | null;
  photo_url?: string | null;
  due?: number;
  outstanding_balance?: number;
}

export interface CounterInvoice {
  id: number;
  invoice_number: string;
  due_date?: string | null;
  total_amount: number | string;
  paid_amount: number | string;
  balance_due: number | string;
  member_membership_id?: number | null;
  membership?: {
    id: number;
    plan?: { id: number; name: string; price: number } | null;
  } | null;
}

export interface CounterPlan {
  id: number;
  name: string;
  duration_days: number;
  price: number;
}

export interface CounterMemberDetail {
  id: number;
  member_code: string;
  first_name: string;
  last_name?: string | null;
  phone: string;
  language?: string | null;
  outstanding_balance: number | string;
  due_breakdown?: { membership: number; store: number; credit?: number; total: number };
  current_membership?: {
    id: number;
    status: string;
    end_date?: string | null;
    plan?: CounterPlan | null;
  } | null;
  active_membership?: {
    id: number;
    status: string;
    end_date?: string | null;
    plan?: CounterPlan | null;
  } | null;
  invoices?: CounterInvoice[];
}

export interface CounterSelection {
  kind: CounterActionKind;
  invoiceId?: number;
  invoiceNumber?: string;
  planId?: number;
  planName?: string;
  totalAmount: number;
  label: string;
}

export interface CounterReceiptResult {
  queued: boolean;
  paymentId?: number;
  receiptNumber?: string;
  receiptQuery?: string;
  publicReceiptUrl?: string;
  apiReceiptUrl?: string;
  amount: number;
  mode: PaymentMode;
  memberId: number;
  memberName: string;
  memberCode: string;
  memberPhone: string;
  memberLanguage?: string | null;
  planName?: string | null;
  validTill?: string | null;
  remainingDue: number;
  utrLast4?: string;
  createdAtMs: number;
  voided?: boolean;
}
