import { buildReceiptText } from '../features/counter/receiptText';

/**
 * WhatsApp Integration Architecture for Gym Business OS
 * Generates direct dispatch links for receipts, renewal reminders, and member welcomes.
 */

export function cleanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`; // Default India country code
  }
  return digits;
}

export function buildWaUrl(phone: string, message: string): string {
  const formattedPhone = cleanPhone(phone);
  const encodedText = encodeURIComponent(message);
  return `https://wa.me/${formattedPhone}?text=${encodedText}`;
}

export function openWhatsApp(phone: string, message: string): void {
  const url = buildWaUrl(phone, message);
  window.open(url, '_blank', 'noopener,noreferrer');
}

export const WhatsAppTemplates = {
  paymentReceipt(params: {
    gymName: string;
    memberName: string;
    amount: number;
    receiptNumber?: string;
    paymentMethod: string;
    planName?: string | null;
    validUntil?: string | null;
    remainingDue?: number;
    footer?: string | null;
    receiptUrl?: string | null;
    lang?: string | null;
  }): string {
    return buildReceiptText(params);
  },

  membershipExpiring(params: {
    gymName: string;
    memberName: string;
    planName: string;
    expiryDate: string;
    daysLeft: number;
  }): string {
    return (
      `*Membership Renewal Alert — ${params.gymName}*\n\n` +
      `Hi ${params.memberName},\n` +
      `Your *${params.planName}* membership expires in *${params.daysLeft} day(s)* on *${params.expiryDate}*.\n\n` +
      `Renew today at the front desk to maintain your streak without interruption! 🏋️\n\n` +
      `Best regards,\n` +
      `_${params.gymName}_`
    );
  },

  welcomeMember(params: {
    gymName: string;
    memberName: string;
    memberCode: string;
    branchName: string;
  }): string {
    return (
      `*Welcome to ${params.gymName}!* 🚀\n\n` +
      `Hi ${params.memberName},\n` +
      `We're thrilled to welcome you to our fitness family!\n\n` +
      `• *Member ID:* ${params.memberCode}\n` +
      `• *Home Branch:* ${params.branchName}\n\n` +
      `Please show your Member ID at the front desk when checking in.\n` +
      `Let's make every workout count!\n\n` +
      `_${params.gymName} Team_`
    );
  },
};
