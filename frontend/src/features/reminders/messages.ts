import type { TFunction } from 'i18next';
import { upiLink } from '../../lib/upi';

export interface ReminderReason {
  key: string;
  amount?: number;
  days?: number;
}

export interface ReminderRunItem {
  member_id: number;
  branch_id?: number | null;
  member_code: string;
  member_name: string;
  first_name: string;
  phone: string;
  language: 'en' | 'hi' | 'mr';
  photo_url?: string | null;
  rule_key: string;
  priority: number;
  reason: ReminderReason;
  reason_days: number;
  amount_due?: number | null;
  due_date?: string | null;
  expiry_date?: string | null;
  message: string;
}

export const ALL_REMINDER_RULE_KEYS = [
  'due_before',
  'due_today',
  'due_after',
  'plan_ending',
  'plan_ended',
  'winback',
  'absent',
  'birthday',
  'new_member',
] as const;

export const VARIABLE_CHIPS = [
  'member_name',
  'gym_name',
  'amount',
  'due_date',
  'days_left',
  'expiry_date',
  'pay_link',
] as const;

const REQUIRED_VARS_BY_RULE: Record<string, string[]> = {
  due_before: ['member_name', 'amount'],
  due_today: ['member_name', 'amount'],
  due_after: ['member_name', 'amount'],
  plan_ending: ['member_name', 'expiry_date'],
  plan_ended: ['member_name', 'expiry_date'],
  winback: ['member_name'],
  absent: ['member_name', 'days_left'],
  birthday: ['member_name'],
  new_member: ['member_name'],
};

export function findMissingVariables(ruleKey: string, body: string): string[] {
  const needed = REQUIRED_VARS_BY_RULE[ruleKey] || [];
  return needed.filter((v) => !body.includes(`{${v}}`));
}

export function renderSampleMessage(
  body: string,
  gymName: string,
  upiId?: string | null,
  lang: 'en' | 'hi' | 'mr' = 'en'
): string {
  const payUrl = upiId
    ? `${upiLink({ pa: upiId, pn: gymName || 'Gym', am: 1500, tn: 'Fee AK-101' })} ${
        lang === 'mr' ? 'किंवा डेस्कवर भरा.' : lang === 'hi' ? 'या डेस्क पर भरें।' : 'or pay at the desk.'
      }`
    : '';

  const vars: Record<string, string> = {
    member_name: 'Rahul',
    gym_name: gymName || 'Akhada Fitness',
    amount: '1,500',
    due_date: '10 Dec 2026',
    days_left: '3',
    expiry_date: '15 Dec 2026',
    member_code: 'AK-101',
    pay_link: payUrl,
  };

  let out = body;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{${k}}`).join(v);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

export function formatReminderReason(t: TFunction, reason?: ReminderReason): string {
  if (!reason) return '';
  const amt = reason.amount ? Number(reason.amount).toLocaleString('en-IN') : '0';
  const days = reason.days ?? 0;

  switch (reason.key) {
    case 'due_before':
      return t('reminders.reason_due_before', { amount: amt, days });
    case 'due_today':
      return t('reminders.reason_due_today', { amount: amt });
    case 'due_after':
      return t('reminders.reason_due_after', { amount: amt, days });
    case 'plan_ending':
      return t('reminders.reason_plan_ending', { days });
    case 'plan_ended':
      return t('reminders.reason_plan_ended');
    case 'winback':
      return t('reminders.reason_winback', { days });
    case 'absent':
      return t('reminders.reason_absent', { days });
    case 'birthday':
      return t('reminders.reason_birthday');
    case 'new_member':
      return t('reminders.reason_new_member', { days });
    default:
      return '';
  }
}
