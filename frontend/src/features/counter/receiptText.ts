import { money, shortDate } from '../../lib/formatters';

export interface ReceiptTextParams {
  gymName: string;
  memberName: string;
  amount: number;
  paymentMethod: string;
  receiptNumber?: string;
  planName?: string | null;
  validUntil?: string | null;
  remainingDue?: number;
  footer?: string | null;
  receiptUrl?: string | null;
  lang?: string | null;
}

const MODE_LABELS: Record<'en' | 'hi' | 'mr', Record<string, string>> = {
  en: { cash: 'Cash', upi: 'UPI', card: 'Card', bank_transfer: 'Bank transfer', cheque: 'Cheque', online: 'Online' },
  hi: { cash: 'नकद', upi: 'UPI', card: 'कार्ड', bank_transfer: 'बैंक ट्रांसफर', cheque: 'चेक', online: 'ऑनलाइन' },
  mr: { cash: 'रोख', upi: 'UPI', card: 'कार्ड', bank_transfer: 'बँक ट्रान्सफर', cheque: 'चेक', online: 'ऑनलाइन' },
};

function normLang(lang?: string | null): 'en' | 'hi' | 'mr' {
  const short = (lang || 'en').slice(0, 2).toLowerCase();
  if (short === 'hi' || short === 'mr') return short;
  return 'en';
}

export function formatReceiptMode(mode: string, lang?: string | null): string {
  const l = normLang(lang);
  const key = mode.toLowerCase();
  return MODE_LABELS[l][key] || mode.toUpperCase();
}

export function resolveReceiptLanguage(
  gymPref?: unknown,
  memberLang?: string | null,
  staffLang?: string | null,
): 'en' | 'hi' | 'mr' {
  const p = typeof gymPref === 'string' ? gymPref : 'member';
  if (p === 'en' || p === 'hi' || p === 'mr') return p;
  if (memberLang === 'en' || memberLang === 'hi' || memberLang === 'mr') return memberLang;
  return normLang(staffLang);
}

/**
 * Build spoken WhatsApp receipt text in EN, HI, or MR using Latin digits.
 */
export function buildReceiptText(params: ReceiptTextParams): string {
  const l = normLang(params.lang);
  const amt = money(params.amount, l);
  const modeLabel = formatReceiptMode(params.paymentMethod, l);
  const validStr = params.validUntil ? shortDate(params.validUntil, l) : null;
  const dueStr = params.remainingDue && params.remainingDue > 0 ? money(params.remainingDue, l) : null;

  const lines: string[] = [];

  if (l === 'hi') {
    lines.push(`*${params.gymName} — रसीद*`);
    lines.push(`नमस्ते ${params.memberName},`);
    lines.push(`आपके *${amt}* (${modeLabel}) प्राप्त हुए।`);
    if (params.receiptNumber) lines.push(`रसीद क्र.: ${params.receiptNumber}`);
    if (params.planName) lines.push(`प्लान: ${params.planName}`);
    if (validStr) lines.push(`वैधता: ${validStr} तक`);
    if (dueStr) lines.push(`बाकी राशि: ${dueStr}`);
  } else if (l === 'mr') {
    lines.push(`*${params.gymName} — पावती*`);
    lines.push(`नमस्कार ${params.memberName},`);
    lines.push(`तुमचे *${amt}* (${modeLabel}) मिळाले आहेत.`);
    if (params.receiptNumber) lines.push(`पावती क्र.: ${params.receiptNumber}`);
    if (params.planName) lines.push(`प्लॅन: ${params.planName}`);
    if (validStr) lines.push(`वैधता: ${validStr} पर्यंत`);
    if (dueStr) lines.push(`उरलेली बाकी: ${dueStr}`);
  } else {
    lines.push(`*${params.gymName} — Receipt*`);
    lines.push(`Hi ${params.memberName},`);
    lines.push(`Received *${amt}* via ${modeLabel}.`);
    if (params.receiptNumber) lines.push(`Receipt no.: ${params.receiptNumber}`);
    if (params.planName) lines.push(`Plan: ${params.planName}`);
    if (validStr) lines.push(`Valid till: ${validStr}`);
    if (dueStr) lines.push(`Remaining due: ${dueStr}`);
  }

  if (params.receiptUrl) {
    lines.push('');
    lines.push(params.receiptUrl);
  }
  if (params.footer && params.footer.trim()) {
    lines.push('');
    lines.push(params.footer.trim());
  }

  return lines.join('\n');
}
