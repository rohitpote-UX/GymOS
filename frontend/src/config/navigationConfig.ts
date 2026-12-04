import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  CalendarCheck,
  CheckSquare,
  Coins,
  CreditCard,
  Dumbbell,
  Home,
  LayoutDashboard,
  LifeBuoy,
  MessageCircle,
  MoreHorizontal,
  Package,
  Plus,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Target,
  Ticket,
  TrendingDown,
  TrendingUp,
  Truck,
  User,
  Users,
  Utensils,
  Video,
} from 'lucide-react';
import { UserInfo } from '../context/AuthContext';

export type Role =
  | 'gym_owner'
  | 'branch_manager'
  | 'front_desk'
  | 'receptionist'
  | 'trainer'
  | 'accountant'
  | 'inventory_manager'
  | 'member';

export type NavGroupKey = 'gym' | 'money' | 'shop' | 'grow' | 'me';

export interface NavItem {
  id: string;
  labelKey: string;
  defaultLabel: string;
  to: string;
  icon: LucideIcon;
  module?: string;
  roles?: Role[];
  advanced?: boolean;
  group: NavGroupKey;
  isPlus?: boolean;
}

export interface NavSubItem {
  id: string;
  labelKey: string;
  defaultLabel: string;
  to: string;
  icon: LucideIcon;
  module?: string | null;
  roles?: string[];
}

export interface NavDestination {
  id: string;
  labelKey: string;
  defaultLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  to: string;
  module?: string | null;
  roles?: string[];
  subItems?: NavSubItem[];
}

export const NAVIGATION_DESTINATIONS: NavDestination[] = [
  // 1. Overview
  {
    id: 'overview',
    labelKey: 'nav.group_overview',
    defaultLabel: 'Overview',
    icon: LayoutDashboard,
    to: '/',
    module: 'overview',
    roles: ['super_admin', 'gym_owner', 'branch_manager'],
    subItems: [
      {
        id: 'overview_today',
        labelKey: 'shell.today',
        defaultLabel: 'Today',
        to: '/',
        icon: Home,
      },
      {
        id: 'overview_dashboard',
        labelKey: 'shell.business',
        defaultLabel: 'Business',
        to: '/business',
        icon: LayoutDashboard,
      },
      {
        id: 'overview_action_center',
        labelKey: 'nav.action_center',
        defaultLabel: 'Actions Needed',
        to: '/action-center',
        icon: ShieldAlert,
      },
    ],
  },

  // 2. Members
  {
    id: 'members',
    labelKey: 'nav.group_members',
    defaultLabel: 'Members',
    icon: Users,
    to: '/members',
    module: 'members',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'receptionist', 'front_desk', 'trainer'],
    subItems: [
      {
        id: 'members_directory',
        labelKey: 'nav.members',
        defaultLabel: 'All Members',
        to: '/members',
        icon: Users,
      },
      {
        id: 'members_plans',
        labelKey: 'common.memberships',
        defaultLabel: 'Plans & Packages',
        to: '/plans',
        icon: Dumbbell,
        roles: ['super_admin', 'gym_owner', 'branch_manager'],
      },
      {
        id: 'members_workouts',
        labelKey: 'fitness.workout_plans',
        defaultLabel: 'Workout Routines',
        to: '/workouts',
        icon: Dumbbell,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'trainer'],
      },
      {
        id: 'members_diets',
        labelKey: 'fitness.diet_plans',
        defaultLabel: 'Diet & Nutrition',
        to: '/diets',
        icon: Utensils,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'trainer'],
      },
      {
        id: 'members_exercise_library',
        labelKey: 'fitness.exercise_library',
        defaultLabel: 'Exercise Video Library',
        to: '/exercise-library',
        icon: Video,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'trainer'],
      },
      {
        id: 'members_pass',
        labelKey: 'nav.member_portal',
        defaultLabel: 'Digital Pass Portal',
        to: '/portal',
        icon: User,
        roles: ['super_admin', 'gym_owner', 'member'],
      },
    ],
  },

  // 3. Attendance
  {
    id: 'attendance',
    labelKey: 'nav.group_attendance',
    defaultLabel: 'Attendance',
    icon: CalendarCheck,
    to: '/attendance',
    module: 'attendance',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'receptionist', 'front_desk', 'trainer'],
    subItems: [
      {
        id: 'attendance_checkin',
        labelKey: 'attendance.check_in',
        defaultLabel: 'Live Attendance & QR',
        to: '/attendance',
        icon: CalendarCheck,
      },
      {
        id: 'attendance_visitor_passes',
        labelKey: 'nav.visitor_passes',
        defaultLabel: 'One-Day Visitor Passes',
        to: '/visitor-passes',
        icon: Ticket,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'receptionist', 'front_desk'],
      },
    ],
  },

  // 4. Finance
  {
    id: 'finance',
    labelKey: 'nav.group_finance',
    defaultLabel: 'Finance & Fees',
    icon: Coins,
    to: '/payments',
    module: 'finance',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'accountant', 'receptionist', 'front_desk'],
    subItems: [
      {
        id: 'finance_payments',
        labelKey: 'nav.payments',
        defaultLabel: 'Collect Fees & Dues',
        to: '/payments',
        icon: Receipt,
      },
      {
        id: 'finance_pending_payments',
        labelKey: 'nav.pending_payments',
        defaultLabel: 'Pending Payments / Udhar',
        to: '/pending-payments',
        icon: CreditCard,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'accountant', 'receptionist', 'front_desk'],
      },
      {
        id: 'finance_cash_closing',
        labelKey: 'nav.cash_closing',
        defaultLabel: 'Daily Cash Closing',
        to: '/cash-closing',
        icon: Coins,
      },
      {
        id: 'finance_expenses',
        labelKey: 'nav.expenses',
        defaultLabel: 'Expenses Management',
        to: '/expenses',
        icon: TrendingDown,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'accountant'],
      },
      {
        id: 'finance_reports',
        labelKey: 'nav.reports',
        defaultLabel: 'Financial Reports',
        to: '/reports',
        icon: BarChart3,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'accountant'],
      },
    ],
  },

  // 5. Sales & Inventory
  {
    id: 'pos_inventory',
    labelKey: 'nav.group_pos_inventory',
    defaultLabel: 'Store & Inventory',
    icon: Package,
    to: '/pos',
    module: 'pos_inventory',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'inventory_manager', 'receptionist', 'front_desk', 'accountant'],
    subItems: [
      {
        id: 'sales_pos',
        labelKey: 'nav.pos',
        defaultLabel: 'Sell Supplements (POS)',
        to: '/pos',
        icon: ShoppingCart,
      },
      {
        id: 'inventory_master',
        labelKey: 'nav.inventory',
        defaultLabel: 'Products & Stock',
        to: '/inventory',
        icon: Package,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'inventory_manager'],
      },
      {
        id: 'inventory_purchases',
        labelKey: 'common.suppliers',
        defaultLabel: 'Purchases & Suppliers',
        to: '/purchases',
        icon: Truck,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'inventory_manager', 'accountant'],
      },
      {
        id: 'inventory_profitability',
        labelKey: 'common.finance',
        defaultLabel: 'Profitability & COGS',
        to: '/profitability',
        icon: TrendingUp,
        roles: ['super_admin', 'gym_owner', 'branch_manager', 'inventory_manager', 'accountant'],
      },
    ],
  },

  // 6. Growth & Leads
  {
    id: 'growth_leads',
    labelKey: 'nav.group_growth_leads',
    defaultLabel: 'Enquiries & WhatsApp',
    icon: Target,
    to: '/leads',
    module: 'leads_crm',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'receptionist', 'front_desk'],
    subItems: [
      {
        id: 'leads_crm_pipeline',
        labelKey: 'nav.leads',
        defaultLabel: 'New Enquiries (Leads)',
        to: '/leads',
        icon: Target,
      },
      {
        id: 'growth_whatsapp',
        labelKey: 'nav.whatsapp',
        defaultLabel: 'WhatsApp Automation',
        to: '/whatsapp',
        icon: MessageCircle,
        module: 'whatsapp',
      },
    ],
  },

  // 7. AI Advisor
  {
    id: 'ai_advisor',
    labelKey: 'nav.group_ai_advisor',
    defaultLabel: 'AI Business Advisor',
    icon: Sparkles,
    to: '/ai-advisor',
    module: 'ai_advisor',
    roles: ['super_admin', 'gym_owner', 'branch_manager'],
    subItems: [],
  },

  // 8. More & Settings
  {
    id: 'more_settings',
    labelKey: 'nav.group_more_settings',
    defaultLabel: 'More & Settings',
    icon: SlidersHorizontal,
    to: '/settings',
    roles: ['super_admin', 'gym_owner', 'branch_manager', 'trainer'],
    subItems: [
      {
        id: 'more_staff',
        labelKey: 'common.staff',
        defaultLabel: 'Staff & Roles',
        to: '/staff',
        icon: ShieldCheck,
        roles: ['super_admin', 'gym_owner', 'branch_manager'],
      },
      {
        id: 'more_trainers',
        labelKey: 'trainers.title',
        defaultLabel: 'Trainers & PT',
        to: '/trainers',
        icon: Dumbbell,
        module: 'pt_trainers',
        roles: ['super_admin', 'gym_owner', 'branch_manager'],
      },
      {
        id: 'more_trainer_workspace',
        labelKey: 'nav.trainer_portal',
        defaultLabel: 'Trainer Workspace',
        to: '/trainer-portal',
        icon: Activity,
        module: 'pt_trainers',
        roles: ['super_admin', 'gym_owner', 'trainer'],
      },
      {
        id: 'more_branches',
        labelKey: 'common.branches',
        defaultLabel: 'Branch Management',
        to: '/branches',
        icon: Building2,
        roles: ['super_admin', 'gym_owner', 'branch_manager'],
      },
      {
        id: 'more_support',
        labelKey: 'nav.support',
        defaultLabel: 'Support Desk',
        to: '/support',
        icon: LifeBuoy,
      },
      {
        id: 'more_billing',
        labelKey: 'auth.plan',
        defaultLabel: 'Plan & Billing',
        to: '/billing',
        icon: CreditCard,
        roles: ['super_admin', 'gym_owner'],
      },
      {
        id: 'more_settings_page',
        labelKey: 'nav.settings',
        defaultLabel: 'Gym Settings',
        to: '/settings',
        icon: Settings,
        roles: ['super_admin', 'gym_owner'],
      },
    ],
  },
];

/**
 * Filter destinations based on user role and active gym modules.
 */
export function getFilteredNavigation(user: UserInfo | null): NavDestination[] {
  if (!user) return [];

  // Dedicated member role view
  if (user.role === 'member') {
    return [
      {
        id: 'member_pass',
        labelKey: 'nav.member_portal',
        defaultLabel: 'Digital Pass',
        icon: User,
        to: '/portal',
        subItems: [],
      },
      {
        id: 'member_support',
        labelKey: 'nav.support',
        defaultLabel: 'Support Tickets',
        icon: LifeBuoy,
        to: '/support',
        subItems: [],
      },
    ];
  }

  // Active modules configured on the gym tenant (if undefined, default to true)
  const gymActiveModules = user.gym?.modules;

  const isModuleActive = (moduleKey?: string | null): boolean => {
    if (!moduleKey || moduleKey === 'overview' || moduleKey === 'members') return true;
    if (!gymActiveModules) return true; // Inherit default if not specifically customized
    return gymActiveModules.includes(moduleKey);
  };

  const isRoleAllowed = (allowedRoles?: string[]): boolean => {
    if (!allowedRoles || allowedRoles.length === 0) return true;
    return allowedRoles.includes(user.role);
  };

  return NAVIGATION_DESTINATIONS.filter((dest) => {
    // Check destination role
    if (!isRoleAllowed(dest.roles)) return false;

    // Check destination module
    if (!isModuleActive(dest.module)) return false;

    return true;
  }).map((dest) => {
    if (!dest.subItems || dest.subItems.length === 0) {
      return dest;
    }

    const filteredSubItems = dest.subItems.filter((sub) => {
      if (!isRoleAllowed(sub.roles)) return false;
      if (!isModuleActive(sub.module)) return false;
      return true;
    });

    return {
      ...dest,
      subItems: filteredSubItems,
    };
  }).filter((dest) => {
    // If a destination was configured with sub-items, but all were filtered out, hide destination
    if (dest.subItems && dest.subItems.length === 0 && dest.id !== 'ai_advisor') {
      return false;
    }
    return true;
  });
}

export function isNavModuleActive(user: UserInfo | null, moduleKey?: string | null): boolean {
  if (!user) return false;
  if (!moduleKey || moduleKey === 'overview' || moduleKey === 'members') return true;
  const mods = user.gym?.modules as unknown;
  if (!mods) return true;
  if (Array.isArray(mods)) return mods.includes(moduleKey);
  if (typeof mods === 'object') return (mods as Record<string, unknown>)[moduleKey] !== false;
  return true;
}

export function isNavRoleAllowed(user: UserInfo | null, allowedRoles?: Role[]): boolean {
  if (!user) return false;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const effectiveRole: Role = user.role === 'super_admin' ? 'gym_owner' : user.role;
  return allowedRoles.includes(effectiveRole);
}

const PLUS_ITEM: NavItem = {
  id: 'nav_plus',
  labelKey: 'shell.plus',
  defaultLabel: 'Quick add',
  to: '#plus',
  icon: Plus,
  group: 'gym',
  isPlus: true,
};

const MORE_ITEM: NavItem = {
  id: 'nav_more',
  labelKey: 'shell.more',
  defaultLabel: 'More',
  to: '/more',
  icon: MoreHorizontal,
  group: 'me',
};

const ALL_NAV_ITEMS: NavItem[] = [
  // Gym
  { id: 'today', labelKey: 'shell.today', defaultLabel: 'Today', to: '/', icon: Home, roles: ['gym_owner', 'branch_manager'], group: 'gym' },
  { id: 'business', labelKey: 'shell.business', defaultLabel: 'Business', to: '/business', icon: LayoutDashboard, roles: ['gym_owner', 'branch_manager'], advanced: true, group: 'gym' },
  { id: 'members', labelKey: 'shell.members', defaultLabel: 'Members', to: '/members', icon: Users, module: 'members', roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk', 'trainer'], group: 'gym' },
  { id: 'attendance', labelKey: 'shell.checkin', defaultLabel: 'Check-in', to: '/attendance', icon: CalendarCheck, module: 'attendance', roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk', 'trainer'], group: 'gym' },
  { id: 'action_center', labelKey: 'shell.actions', defaultLabel: 'Do list', to: '/action-center', icon: CheckSquare, roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk', 'trainer', 'accountant', 'inventory_manager'], group: 'gym' },
  { id: 'plans', labelKey: 'shell.plans', defaultLabel: 'Plans', to: '/plans', icon: CreditCard, module: 'members', roles: ['gym_owner', 'branch_manager'], group: 'gym' },
  { id: 'trainer_portal', labelKey: 'shell.trainer_portal', defaultLabel: 'Trainer view', to: '/trainer-portal', icon: Activity, module: 'pt_trainers', roles: ['gym_owner', 'trainer'], group: 'gym' },
  { id: 'trainers', labelKey: 'shell.trainers', defaultLabel: 'Trainers', to: '/trainers', icon: Dumbbell, module: 'pt_trainers', roles: ['gym_owner', 'branch_manager'], group: 'gym' },
  { id: 'workouts', labelKey: 'shell.workouts', defaultLabel: 'Workouts', to: '/workouts', icon: Dumbbell, roles: ['gym_owner', 'branch_manager', 'trainer'], group: 'gym' },
  { id: 'diets', labelKey: 'shell.diets', defaultLabel: 'Diet plans', to: '/diets', icon: Utensils, roles: ['gym_owner', 'branch_manager', 'trainer'], group: 'gym' },
  { id: 'exercises', labelKey: 'shell.exercises', defaultLabel: 'Exercises', to: '/exercise-library', icon: Video, roles: ['gym_owner', 'branch_manager', 'trainer'], group: 'gym' },
  { id: 'visitor_passes', labelKey: 'shell.visitor_passes', defaultLabel: 'Day pass', to: '/visitor-passes', icon: Ticket, module: 'attendance', roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk'], group: 'gym' },

  // Money
  { id: 'payments', labelKey: 'shell.money', defaultLabel: 'Money', to: '/payments', icon: Receipt, module: 'finance', roles: ['gym_owner', 'branch_manager', 'accountant', 'receptionist', 'front_desk'], group: 'money' },
  { id: 'pending_payments', labelKey: 'shell.udhar', defaultLabel: 'Udhar', to: '/pending-payments', icon: CreditCard, module: 'finance', roles: ['gym_owner', 'branch_manager', 'accountant', 'receptionist', 'front_desk'], group: 'money' },
  { id: 'cash_closing', labelKey: 'shell.cash_closing', defaultLabel: 'Cash register', to: '/cash-closing', icon: Coins, module: 'finance', roles: ['gym_owner', 'branch_manager', 'accountant', 'receptionist', 'front_desk'], group: 'money' },
  { id: 'expenses', labelKey: 'shell.expenses', defaultLabel: 'Expenses', to: '/expenses', icon: TrendingDown, module: 'finance', roles: ['gym_owner', 'branch_manager', 'accountant'], group: 'money' },
  { id: 'reports', labelKey: 'shell.reports', defaultLabel: 'Reports', to: '/reports', icon: BarChart3, module: 'finance', roles: ['gym_owner', 'branch_manager', 'accountant'], advanced: true, group: 'money' },
  { id: 'profitability', labelKey: 'shell.profitability', defaultLabel: 'Profit', to: '/profitability', icon: TrendingUp, module: 'pos_inventory', roles: ['gym_owner', 'branch_manager', 'inventory_manager', 'accountant'], advanced: true, group: 'money' },

  // Shop
  { id: 'pos', labelKey: 'shell.sell', defaultLabel: 'Sell', to: '/pos', icon: ShoppingCart, module: 'pos_inventory', roles: ['gym_owner', 'branch_manager', 'inventory_manager', 'receptionist', 'front_desk', 'accountant'], group: 'shop' },
  { id: 'inventory', labelKey: 'shell.stock', defaultLabel: 'Stock', to: '/inventory', icon: Package, module: 'pos_inventory', roles: ['gym_owner', 'branch_manager', 'inventory_manager'], group: 'shop' },
  { id: 'purchases', labelKey: 'shell.purchases', defaultLabel: 'Purchases', to: '/purchases', icon: Truck, module: 'pos_inventory', roles: ['gym_owner', 'branch_manager', 'inventory_manager', 'accountant'], advanced: true, group: 'shop' },

  // Grow
  { id: 'leads', labelKey: 'shell.leads', defaultLabel: 'Enquiries', to: '/leads', icon: Target, module: 'leads_crm', roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk'], group: 'grow' },
  { id: 'whatsapp', labelKey: 'shell.whatsapp', defaultLabel: 'WhatsApp', to: '/whatsapp', icon: MessageCircle, module: 'whatsapp', roles: ['gym_owner', 'branch_manager', 'receptionist', 'front_desk'], advanced: true, group: 'grow' },
  { id: 'ai_advisor', labelKey: 'shell.ai_advisor', defaultLabel: 'AI Advisor', to: '/ai-advisor', icon: Sparkles, module: 'ai_advisor', roles: ['gym_owner', 'branch_manager'], advanced: true, group: 'grow' },

  // Me
  { id: 'staff', labelKey: 'shell.staff', defaultLabel: 'Staff', to: '/staff', icon: ShieldCheck, roles: ['gym_owner', 'branch_manager'], group: 'me' },
  { id: 'branches', labelKey: 'shell.branches', defaultLabel: 'Branches', to: '/branches', icon: Building2, roles: ['gym_owner', 'branch_manager'], advanced: true, group: 'me' },
  { id: 'billing', labelKey: 'shell.billing', defaultLabel: 'Plan & bill', to: '/billing', icon: CreditCard, roles: ['gym_owner'], group: 'me' },
  { id: 'settings', labelKey: 'shell.settings', defaultLabel: 'Settings', to: '/settings', icon: Settings, roles: ['gym_owner'], group: 'me' },
  { id: 'member_portal', labelKey: 'shell.member_portal', defaultLabel: 'Member pass', to: '/portal', icon: User, roles: ['gym_owner', 'member'], advanced: true, group: 'me' },
  { id: 'support', labelKey: 'shell.support', defaultLabel: 'Help', to: '/support', icon: LifeBuoy, group: 'me' },
];

export function bottomBarFor(user: UserInfo | null, _simpleMode: boolean): NavItem[] {
  if (!user) return [];
  const role: Role = user.role === 'super_admin' ? 'gym_owner' : user.role;

  const pick = (specs: NavItem[]): NavItem[] =>
    specs.filter((item) => item.isPlus || item.id === 'nav_more' || isNavModuleActive(user, item.module)).slice(0, 5);

  if (role === 'gym_owner' || role === 'branch_manager') {
    return pick([
      { id: 'bb_today', labelKey: 'shell.today', defaultLabel: 'Today', to: '/', icon: Home, group: 'gym' },
      { id: 'bb_members', labelKey: 'shell.members', defaultLabel: 'Members', to: '/members', icon: Users, module: 'members', group: 'gym' },
      PLUS_ITEM,
      { id: 'bb_money', labelKey: 'shell.money', defaultLabel: 'Money', to: '/payments', icon: Receipt, module: 'finance', group: 'money' },
      MORE_ITEM,
    ]);
  }

  if (role === 'front_desk' || role === 'receptionist') {
    return pick([
      { id: 'bb_checkin', labelKey: 'shell.checkin', defaultLabel: 'Check-in', to: '/attendance', icon: CalendarCheck, module: 'attendance', group: 'gym' },
      { id: 'bb_members', labelKey: 'shell.members', defaultLabel: 'Members', to: '/members', icon: Users, module: 'members', group: 'gym' },
      PLUS_ITEM,
      { id: 'bb_money', labelKey: 'shell.money', defaultLabel: 'Money', to: '/payments', icon: Receipt, module: 'finance', group: 'money' },
      MORE_ITEM,
    ]);
  }

  if (role === 'trainer') {
    return pick([
      { id: 'bb_trainer', labelKey: 'shell.my_members', defaultLabel: 'My members', to: '/trainer-portal', icon: Activity, module: 'pt_trainers', group: 'gym' },
      { id: 'bb_checkin', labelKey: 'shell.checkin', defaultLabel: 'Check-in', to: '/attendance', icon: CalendarCheck, module: 'attendance', group: 'gym' },
      { id: 'bb_workouts', labelKey: 'shell.workouts', defaultLabel: 'Workouts', to: '/workouts', icon: Dumbbell, group: 'gym' },
      MORE_ITEM,
    ]);
  }

  if (role === 'accountant') {
    return pick([
      { id: 'bb_money', labelKey: 'shell.money', defaultLabel: 'Money', to: '/payments', icon: Receipt, module: 'finance', group: 'money' },
      { id: 'bb_udhar', labelKey: 'shell.udhar', defaultLabel: 'Udhar', to: '/pending-payments', icon: CreditCard, module: 'finance', group: 'money' },
      { id: 'bb_expenses', labelKey: 'shell.expenses', defaultLabel: 'Expenses', to: '/expenses', icon: TrendingDown, module: 'finance', group: 'money' },
      MORE_ITEM,
    ]);
  }

  if (role === 'inventory_manager') {
    return pick([
      { id: 'bb_sell', labelKey: 'shell.sell', defaultLabel: 'Sell', to: '/pos', icon: ShoppingCart, module: 'pos_inventory', group: 'shop' },
      { id: 'bb_stock', labelKey: 'shell.stock', defaultLabel: 'Stock', to: '/inventory', icon: Package, module: 'pos_inventory', group: 'shop' },
      { id: 'bb_purchases', labelKey: 'shell.purchases', defaultLabel: 'Purchases', to: '/purchases', icon: Truck, module: 'pos_inventory', group: 'shop' },
      MORE_ITEM,
    ]);
  }

  return [
    { id: 'bb_portal', labelKey: 'shell.member_portal', defaultLabel: 'Member pass', to: '/portal', icon: User, group: 'me' },
    { id: 'bb_support', labelKey: 'shell.support', defaultLabel: 'Help', to: '/support', icon: LifeBuoy, group: 'me' },
  ];
}

export function moreItemsFor(user: UserInfo | null, simpleMode: boolean): Record<NavGroupKey, NavItem[]> {
  const grouped: Record<NavGroupKey, NavItem[]> = { gym: [], money: [], shop: [], grow: [], me: [] };
  if (!user) return grouped;

  ALL_NAV_ITEMS.forEach((item) => {
    if (!isNavRoleAllowed(user, item.roles)) return;
    if (!isNavModuleActive(user, item.module)) return;
    if (simpleMode && item.advanced) return;
    grouped[item.group].push(item);
  });

  return grouped;
}

export function allSearchablePagesFor(user: UserInfo | null): NavItem[] {
  if (!user) return [];
  return ALL_NAV_ITEMS.filter(
    (item) => isNavRoleAllowed(user, item.roles) && isNavModuleActive(user, item.module),
  );
}
