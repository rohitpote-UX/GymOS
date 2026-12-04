import { XCircle } from 'lucide-react';
import type { MemberDetail } from '../types';

interface CancelSheetProps {
  member: MemberDetail;
  cancelReason: string;
  setCancelReason: (reason: string) => void;
  refundAmount: string;
  setRefundAmount: (amount: string) => void;
  refundMode: string;
  setRefundMode: (mode: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function CancelSheet({
  member,
  cancelReason,
  setCancelReason,
  refundAmount,
  setRefundAmount,
  refundMode,
  setRefundMode,
  saving,
  onClose,
  onConfirm,
}: CancelSheetProps) {
  if (!member.active_membership) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
          <XCircle className="w-5 h-5 text-rose-500" />
          Cancel Membership: {member.first_name}
        </h3>
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              Cancellation Reason *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Relocating, medical issue..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Refund Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Refund Mode</label>
              <select
                value={refundMode}
                onChange={(e) => setRefundMode(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={onClose}
              className="px-4 py-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={() => onConfirm(member.active_membership!.id)}
              disabled={saving}
              className="bg-rose-500 hover:bg-rose-600 font-bold px-4 py-2 rounded-xl text-white cursor-pointer"
            >
              Cancel & Process Refund
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
