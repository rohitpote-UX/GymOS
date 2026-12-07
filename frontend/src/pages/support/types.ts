import type { StatusKind } from '../../components/ui';

export type Scope = 'gym_member' | 'saas_platform';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface TicketMessage {
  id: number;
  message: string;
  created_at: string;
  user?: { id: number; name: string; role: string } | null;
}

export interface SupportTicket {
  id: number;
  ticket_number: string;
  scope: Scope;
  category: string;
  priority: Priority;
  subject: string;
  description: string;
  status: TicketStatus;
  created_at: string;
  member?: { id: number; first_name: string; last_name?: string | null; member_code: string; phone?: string } | null;
  creator?: { id: number; name: string; role: string } | null;
  assignee?: { id: number; name: string; role: string } | null;
  messages?: TicketMessage[];
}

export const MEMBER_CATEGORIES = ['equipment', 'locker', 'cleanliness', 'billing', 'trainer'] as const;
export const APP_CATEGORIES = ['software_bug', 'feature_request', 'billing'] as const;
export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent'];
export const STATUSES: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed'];

export const statusPill = (s: TicketStatus): StatusKind => (s === 'open' ? 'new' : s === 'in_progress' ? 'ending' : 'frozen');

export const TEXTAREA_CLS =
  'w-full min-h-24 px-3 py-2 rounded-xl bg-ak-sunken border border-ak-line ak-body text-ak-ink focus:outline-none focus:border-ak-red';
