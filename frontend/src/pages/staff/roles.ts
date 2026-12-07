export interface StaffUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  is_active: boolean;
  photo_data?: string | null;
  primary_branch_id?: number | null;
  primary_branch?: { id: number; name: string } | null;
  branches?: Array<{ id: number; name: string }>;
}

export interface BranchItem {
  id: number;
  name: string;
}

export const ASSIGNABLE_ROLES = ['branch_manager', 'front_desk', 'trainer', 'accountant', 'inventory_manager'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** Plain-language abilities shown as ticks. Mirrors the server's role map (User::rolePermissions). */
export const ABILITIES = ['money', 'refund', 'members', 'enquiries', 'shop', 'stock', 'workouts', 'reports', 'staff'] as const;
export type Ability = (typeof ABILITIES)[number];

const CAN: Record<string, Ability[]> = {
  gym_owner: [...ABILITIES],
  branch_manager: ['money', 'refund', 'members', 'enquiries', 'shop', 'stock', 'workouts', 'reports'],
  front_desk: ['money', 'members', 'enquiries', 'shop'],
  receptionist: ['money', 'members', 'enquiries', 'shop'],
  trainer: ['workouts'],
  accountant: ['money', 'shop', 'reports'],
  inventory_manager: ['shop', 'stock'],
};

export const canDo = (role: string, a: Ability) => (CAN[role] ?? []).includes(a);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
