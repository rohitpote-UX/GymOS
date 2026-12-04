/**
 * Multilingual Akhada formatters for Indian Gym Business OS.
 * Always emits Latin digits with Indian grouping across EN, HI, and MR.
 */

const LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN-u-nu-latn',
  mr: 'mr-IN-u-nu-latn',
};

const REL_LABELS: Record<'en' | 'hi' | 'mr', { today: string; tomorrow: string; inDays: (n: number) => string; daysAgo: (n: number) => string }> = {
  en: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    inDays: (n) => (n === 1 ? 'In 1 day' : `In ${n} days`),
    daysAgo: (n) => (n === 1 ? '1 day ago' : `${n} days ago`),
  },
  hi: {
    today: 'आज',
    tomorrow: 'कल',
    inDays: (n) => `${n} दिन में`,
    daysAgo: (n) => `${n} दिन पहले`,
  },
  mr: {
    today: 'आज',
    tomorrow: 'उद्या',
    inDays: (n) => `${n} दिवसांत`,
    daysAgo: (n) => `${n} दिवसांपूर्वी`,
  },
};

function resolveLocale(lang: string): string {
  const short = (lang || 'en').slice(0, 2).toLowerCase();
  return LOCALE_MAP[short] || 'en-IN';
}

function parseDateInput(dateInput: string | Date | null | undefined): Date | null {
  if (!dateInput) return null;
  if (dateInput instanceof Date) {
    return isNaN(dateInput.getTime()) ? null : dateInput;
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateInput).trim());
  if (isoDateOnly) {
    const [, y, m, d] = isoDateOnly;
    const localDate = new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
    return isNaN(localDate.getTime()) ? null : localDate;
  }
  const parsed = new Date(dateInput);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format INR currency cleanly: whole rupees omit decimals (₹1,500),
 * fractional values keep two decimals (₹1,500.50).
 */
export function money(amount: number | string | null | undefined, lang: string = 'en'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  if (isNaN(num)) return '₹0';

  const rounded = Math.round(num * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  const val = isWhole ? Math.round(rounded) : rounded;
  void resolveLocale(lang);

  try {
    const sign = val < 0 ? '-' : '';
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: isWhole ? 0 : 2,
    }).format(Math.abs(val));
    return `${sign}₹${formatted}`;
  } catch {
    return `₹${val.toLocaleString('en-IN', {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: isWhole ? 0 : 2,
    })}`;
  }
}

/**
 * Format currency using Akhada rules (alias preserving legacy callers).
 */
export function formatCurrency(amount: number | string | null | undefined, lang: string = 'en'): string {
  return money(amount, lang);
}

/**
 * Format numbers with Indian commas and Latin digits (e.g. 1,50,000)
 */
export function formatNumber(num: number | string | null | undefined, lang: string = 'en'): string {
  const val = typeof num === 'string' ? parseFloat(num) : (num ?? 0);
  if (isNaN(val)) return '0';

  const intlLocale = resolveLocale(lang);
  try {
    return new Intl.NumberFormat(intlLocale).format(val);
  } catch {
    return val.toLocaleString('en-IN');
  }
}

/**
 * Short spoken date (e.g. "4 Dec", "4 डिसें", including year only if not current year).
 */
export function shortDate(
  dateInput: string | Date | null | undefined,
  lang: string = 'en',
  nowRef?: Date
): string {
  const date = parseDateInput(dateInput);
  if (!date) return '—';

  const now = nowRef || new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  const intlLocale = resolveLocale(lang);
  const options: Intl.DateTimeFormatOptions = sameYear
    ? { day: 'numeric', month: 'short' }
    : { day: 'numeric', month: 'short', year: 'numeric' };

  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return date.toLocaleDateString('en-IN', options);
  }
}

/**
 * Localized date formatter preserving signature while defaulting to shortDate rules.
 */
export function formatDate(
  dateInput: string | Date | null | undefined,
  lang: string = 'en',
  options?: Intl.DateTimeFormatOptions
): string {
  if (!options) {
    return shortDate(dateInput, lang);
  }
  const date = parseDateInput(dateInput);
  if (!date) return '—';

  const intlLocale = resolveLocale(lang);
  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return date.toLocaleDateString('en-IN', options);
  }
}

/**
 * Format date & time with Latin digits (omits year when current year).
 */
export function formatDateTime(
  dateInput: string | Date | null | undefined,
  lang: string = 'en'
): string {
  const date = parseDateInput(dateInput);
  if (!date) return '—';

  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  const intlLocale = resolveLocale(lang);
  const options: Intl.DateTimeFormatOptions = sameYear
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }
    : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true };

  try {
    return new Intl.DateTimeFormat(intlLocale, options).format(date);
  } catch {
    return date.toLocaleString('en-IN');
  }
}

export type RelativeTranslator = (
  key: 'common.today' | 'common.tomorrow' | 'common.in_days' | 'common.days_ago',
  defaultValue: string,
  options?: { count?: number }
) => string;

/**
 * Spoken relative day label ("Today", "Tomorrow", "In 3 days", "3 days ago").
 */
export function relativeDay(
  dateInput: string | Date | null | undefined,
  lang: string = 'en',
  translatorOrNow?: RelativeTranslator | Date,
  nowRef?: Date
): string {
  const date = parseDateInput(dateInput);
  if (!date) return '—';

  const tFn = typeof translatorOrNow === 'function' ? translatorOrNow : undefined;
  const baseNow = translatorOrNow instanceof Date ? translatorOrNow : nowRef || new Date();

  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate());
  const diffDays = Math.round((targetDay.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

  const shortLang = (lang || 'en').slice(0, 2).toLowerCase();
  const pack = REL_LABELS[shortLang === 'hi' || shortLang === 'mr' ? shortLang : 'en'];

  if (diffDays === 0) {
    return tFn ? tFn('common.today', pack.today) : pack.today;
  }
  if (diffDays === 1) {
    return tFn ? tFn('common.tomorrow', pack.tomorrow) : pack.tomorrow;
  }
  if (diffDays > 1) {
    return tFn
      ? tFn('common.in_days', pack.inDays(diffDays), { count: diffDays })
      : pack.inDays(diffDays);
  }
  const absDays = Math.abs(diffDays);
  return tFn
    ? tFn('common.days_ago', pack.daysAgo(absDays), { count: absDays })
    : pack.daysAgo(absDays);
}

/**
 * Normalize mobile numbers, especially Indian (+91, spaces, hyphens, leading 0)
 */
export function normalizePhoneNumber(raw: string | null | undefined): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

/**
 * Readable Indian mobile formatting ("98200 12345").
 */
export function phoneDisplay(raw: string | null | undefined): string {
  const digits = normalizePhoneNumber(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return (raw || '').trim() || '—';
}

/**
 * Split full contact name into first and last name tokens safely
 */
export function parseContactName(rawName: string | null | undefined): { firstName: string; lastName: string } {
  if (!rawName) return { firstName: '', lastName: '' };
  const parts = rawName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  const firstName = parts[0];
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  return { firstName, lastName };
}
