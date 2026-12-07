import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ClipboardPaste,
  Dumbbell,
  IndianRupee,
  ListChecks,
  MessageCircle,
  Package,
  Phone,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  ShoppingCart,
  Tag,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

export type TopicKey =
  | "today"
  | "members"
  | "import"
  | "attendance"
  | "payments"
  | "leads"
  | "reminders"
  | "expenses"
  | "stock"
  | "reports"
  | "plans"
  | "staff"
  | "settings"
  | "workouts"
  | "general";

/** Three pictures (icons) per screen; the words live in the locale files as help.<topic>.s1..s3. */
export const TOPIC_ICONS: Record<
  TopicKey,
  [LucideIcon, LucideIcon, LucideIcon]
> = {
  today: [ListChecks, Phone, CheckCircle2],
  members: [Search, UserPlus, IndianRupee],
  import: [ClipboardPaste, ListChecks, CheckCircle2],
  attendance: [QrCode, Search, CalendarCheck],
  payments: [Search, IndianRupee, Receipt],
  leads: [Plus, Phone, UserPlus],
  reminders: [Bell, MessageCircle, CheckCircle2],
  expenses: [Plus, Wallet, BarChart3],
  stock: [Package, ShoppingCart, Receipt],
  reports: [BarChart3, IndianRupee, Users],
  plans: [Tag, IndianRupee, CheckCircle2],
  staff: [UserPlus, ListChecks, Settings],
  settings: [Settings, QrCode, Receipt],
  workouts: [Dumbbell, Users, CheckCircle2],
  general: [Search, Plus, MessageCircle],
};

const ROUTES: Array<[RegExp, TopicKey]> = [
  [/^\/members\/import/, "import"],
  [/^\/members/, "members"],
  [/^\/(attendance|visitor-passes|counter)/, "attendance"],
  [/^\/(payments|pending-payments|invoices|cash-closing)/, "payments"],
  [/^\/leads/, "leads"],
  [/^\/(whatsapp|reminders|action-center)/, "reminders"],
  [/^\/expenses/, "expenses"],
  [/^\/(inventory|pos|purchases)/, "stock"],
  [/^\/(reports|profitability|business)/, "reports"],
  [/^\/plans/, "plans"],
  [/^\/(staff|trainers|branches)/, "staff"],
  [/^\/(settings|billing)/, "settings"],
  [/^\/(workouts|diets|exercise-library|trainer-portal)/, "workouts"],
  [/^\/$/, "today"],
];

export const topicFor = (path: string): TopicKey =>
  ROUTES.find(([re]) => re.test(path))?.[1] ?? "general";
