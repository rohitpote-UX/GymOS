// -------------------------------------------------------------
// Interfaces & Types
// -------------------------------------------------------------
export interface PlatformMetrics {
  total_gyms: number;
  active_gyms: number;
  suspended_gyms: number;
  expired_subscriptions: number;
  pending_gyms: number;
  trial_gyms: number;
  total_members: number;
  total_branches: number;
  mrr: number;
  new_registrations: number;
  saas_revenue: number;
}

export interface RecentGymItem {
  id: number;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  branches_count?: number;
  members_count?: number;
  plan?: {
    id: number;
    name: string;
    price: number;
    interval: string;
  };
  users?: Array<{
    id: number;
    name: string;
    email: string;
    phone?: string;
  }>;
}

export interface RecentPaymentItem {
  id: number;
  amount: number;
  currency: string;
  payment_method: string;
  period_start?: string;
  period_end?: string;
  created_at: string;
  gym?: {
    id: number;
    name: string;
    slug: string;
  };
  plan?: {
    id: number;
    name: string;
  };
  payload?: {
    reference?: string;
    verified_by_admin?: string;
  };
}

export interface ExpiringSubItem {
  id: number;
  name: string;
  slug: string;
  subscription_expires_at: string;
  plan?: {
    name: string;
  };
  users?: Array<{
    name: string;
    phone?: string;
    email: string;
  }>;
}

export interface SuspendedGymItem {
  id: number;
  name: string;
  slug: string;
  updated_at: string;
  plan?: {
    name: string;
  };
}

export interface AuditRecord {
  id: number;
  event: string;
  ip_address: string;
  created_at: string;
  user?: {
    id?: number;
    name: string;
    email: string;
  };
  gym?: {
    id?: number;
    name: string;
    slug: string;
  };
  payload?: Record<string, any>;
}

export interface GymRecord {
  id: number;
  name: string;
  slug: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  status: 'active' | 'suspended' | 'trial' | 'expired' | 'pending';
  subscription_expires_at?: string;
  branches_count: number;
  members_count: number;
  saas_plan_id?: number;
  plan?: {
    id: number;
    name: string;
    price: number;
    interval: string;
    branch_limit?: number;
    member_limit?: number;
    modules?: string[];
  };
  users?: Array<{
    id: number;
    name: string;
    email: string;
    phone?: string;
    role: string;
  }>;
  assets?: Array<{
    id: number;
    kind: string;
    path: string;
  }>;
  branches?: Array<{
    id: number;
    name: string;
    code: string;
    phone?: string;
    address?: string;
    is_active: boolean;
  }>;
  module_access?: Record<string, boolean>;
  created_at: string;
}

export interface SaasPlanItem {
  id: number;
  code: string;
  name: string;
  price: number;
  interval: string;
  branch_limit: number;
  member_limit: number;
  features?: string[];
  modules?: string[];
  gyms_count?: number;
  is_active?: boolean;
}

export interface PlatformTicket {
  id: number;
  ticket_number: string;
  category: string;
  priority: string;
  subject: string;
  description: string;
  status: string;
  created_at: string;
  gym?: {
    id: number;
    name: string;
    slug: string;
  };
  creator?: {
    id: number;
    name: string;
    email: string;
  };
  messages?: Array<{
    id: number;
    message: string;
    created_at: string;
    user?: {
      name: string;
      role: string;
    };
  }>;
}

export type AdminTabType = 'dashboard' | 'gyms' | 'exercise-library' | 'plans' | 'payments' | 'tickets' | 'audit';
