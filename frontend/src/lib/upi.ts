export interface UpiLinkParams {
  pa: string;
  pn: string;
  am: number;
  tn: string;
}

/**
 * Build a standard NPCI UPI intent link with 2-decimal INR amount and <= 40 char note.
 */
export function upiLink({ pa, pn, am, tn }: UpiLinkParams): string {
  const cleanPa = pa.trim();
  const cleanPn = (pn || 'Gym').trim().slice(0, 50) || 'Gym';
  const amountValue = Number.isFinite(am) ? Math.max(0, am) : 0;
  const amountStr = amountValue.toFixed(2);
  const cleanTn = (tn || 'Payment').trim().slice(0, 40) || 'Payment';

  return (
    `upi://pay?pa=${encodeURIComponent(cleanPa)}` +
    `&pn=${encodeURIComponent(cleanPn)}` +
    `&am=${encodeURIComponent(amountStr)}` +
    `&cu=INR` +
    `&tn=${encodeURIComponent(cleanTn)}`
  );
}
