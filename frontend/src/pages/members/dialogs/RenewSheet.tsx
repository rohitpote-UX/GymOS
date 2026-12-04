import type React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, X } from 'lucide-react';
import type { MemberDetail, MembershipPlan } from '../types';

interface RenewSheetProps {
  member: MemberDetail;
  plans: MembershipPlan[];
  renewPlanId: string;
  setRenewPlanId: (id: string) => void;
  renewPaidAmount: string;
  setRenewPaidAmount: (v: string) => void;
  renewDiscountAmount: string;
  setRenewDiscountAmount: (v: string) => void;
  renewDiscountReason: string;
  setRenewDiscountReason: (v: string) => void;
  renewPaymentDueDate: string;
  setRenewPaymentDueDate: (v: string) => void;
  renewPaymentMethod: string;
  setRenewPaymentMethod: (v: string) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function RenewSheet({
  member,
  plans,
  renewPlanId,
  setRenewPlanId,
  renewPaidAmount,
  setRenewPaidAmount,
  renewDiscountAmount,
  setRenewDiscountAmount,
  renewDiscountReason,
  setRenewDiscountReason,
  renewPaymentDueDate,
  setRenewPaymentDueDate,
  renewPaymentMethod,
  setRenewPaymentMethod,
  saving,
  onClose,
  onSubmit,
}: RenewSheetProps) {
  const { t } = useTranslation();

  const selectedPlan = renewPlanId ? plans.find((x) => x.id === parseInt(renewPlanId, 10)) : undefined;
  const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
  const disc = parseFloat(renewDiscountAmount || '0') || 0;
  const finalPrice = Math.max(0, basePrice - disc);
  const paid = parseFloat(renewPaidAmount || '0') || 0;
  const pendingDue = Math.max(0, finalPrice - paid);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('members.renew_membership', 'Renew Membership')}</span>
          </h3>
          <button
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs space-y-1">
          <span className="text-slate-500 dark:text-slate-400 block">{t('common.member', 'Member')}:</span>
          <span className="text-slate-900 dark:text-white font-bold text-sm">
            {member.first_name} {member.last_name} ({member.member_code})
          </span>
          <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px] block">
            {t('common.phone', 'Phone')}: {member.phone}
          </span>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
              {t('memberships.plan_name', 'Select Renewal Plan')} *
            </label>
            <select
              required
              value={renewPlanId}
              onChange={(e) => {
                const id = e.target.value;
                setRenewPlanId(id);
                const p = plans.find((x) => x.id === parseInt(id, 10));
                if (p) setRenewPaidAmount(p.price.toString());
              }}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="">Select Plan...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{Number(p.price).toLocaleString('en-IN')} ({p.duration_days} {t('common.days', 'Days')})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                {t('payments.amount_to_collect', 'Paid Amount (₹)')} *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={renewPaidAmount}
                onChange={(e) => setRenewPaidAmount(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                {t('payments.discount', 'Discount (₹)')}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={renewDiscountAmount}
                onChange={(e) => setRenewDiscountAmount(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {renewPlanId && (
            <div className="p-3 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Base Plan Fee:</span>
                <span className="font-mono text-slate-900 dark:text-white">₹{basePrice.toLocaleString('en-IN')}</span>
              </div>
              {disc > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount:</span>
                  <span className="font-mono font-bold">-₹{disc.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-slate-800">
                <span>Final Net Payable:</span>
                <span className="font-mono text-slate-900 dark:text-white">₹{finalPrice.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Collected Today:</span>
                <span className="font-mono font-bold">₹{paid.toLocaleString('en-IN')}</span>
              </div>
              <div
                className={`flex justify-between font-bold p-2 rounded-lg ${
                  pendingDue > 0
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <span>{pendingDue > 0 ? 'Pending Balance (बाकी रक्कम):' : 'Status:'}</span>
                <span className="font-mono text-sm">
                  {pendingDue > 0 ? `₹${pendingDue.toLocaleString('en-IN')}` : 'PAID IN FULL'}
                </span>
              </div>
            </div>
          )}

          {disc > 0 && (
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Discount Reason (सूट देण्याचे कारण)
              </label>
              <input
                type="text"
                placeholder="e.g. Concession / Festival offer"
                value={renewDiscountReason}
                onChange={(e) => setRenewDiscountReason(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {renewPlanId && pendingDue > 0 && (
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                Payment Due Date (बाकी देय तारीख) *
              </label>
              <input
                type="date"
                required
                value={renewPaymentDueDate}
                onChange={(e) => setRenewPaymentDueDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              />
            </div>
          )}

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
              {t('common.payment_mode', 'Payment Method')} *
            </label>
            <select
              value={renewPaymentMethod}
              onChange={(e) => setRenewPaymentMethod(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
              <option value="cash">Cash (रोख)</option>
              <option value="card">Card / POS</option>
              <option value="bank_transfer">Net Banking / NEFT</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t('common.close', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover font-bold px-4 py-2 rounded-xl text-white cursor-pointer shadow-lg shadow-red-600/30"
            >
              {saving ? t('common.saving', 'Saving...') : t('members.renew_membership', 'Confirm Renewal & Collect')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
