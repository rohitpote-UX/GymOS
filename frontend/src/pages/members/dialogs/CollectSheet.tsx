import type React from 'react';
import { Receipt, X } from 'lucide-react';
import type { MemberDetail } from '../types';

interface CollectSheetProps {
  member: MemberDetail;
  collectAmount: string;
  setCollectAmount: (v: string) => void;
  collectMethod: string;
  setCollectMethod: (v: string) => void;
  collectNotes: string;
  setCollectNotes: (v: string) => void;
  collectingPayment: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function CollectSheet({
  member,
  collectAmount,
  setCollectAmount,
  collectMethod,
  setCollectMethod,
  collectNotes,
  setCollectNotes,
  collectingPayment,
  onClose,
  onSubmit,
}: CollectSheetProps) {
  const totalDue = Number(member.outstanding_balance || 0);
  const paying = parseFloat(collectAmount || '0') || 0;
  const remaining = Math.max(0, totalDue - paying);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Collect Due Payment / बाकी जमा करा</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs space-y-1">
          <span className="text-slate-500 dark:text-slate-400 block">Member:</span>
          <span className="text-slate-900 dark:text-white font-bold text-sm">
            {member.first_name} {member.last_name} ({member.member_code})
          </span>
          <div className="flex justify-between pt-1 font-mono">
            <span className="text-red-700 dark:text-red-300">Total Outstanding:</span>
            <span className="text-red-600 dark:text-red-400 font-bold text-sm">
              ₹{totalDue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
              Collection Amount (₹) *
            </label>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              max={totalDue}
              value={collectAmount}
              onChange={(e) => setCollectAmount(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCollectAmount(String(member.outstanding_balance || ''))}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] hover:bg-emerald-500/25 cursor-pointer"
            >
              Full (₹{totalDue.toLocaleString('en-IN')})
            </button>
            {totalDue > 1000 && (
              <button
                type="button"
                onClick={() => setCollectAmount(String(Math.round(totalDue / 2)))}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                50% (₹{Math.round(totalDue / 2).toLocaleString('en-IN')})
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollectAmount('1000')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              ₹1,000
            </button>
            <button
              type="button"
              onClick={() => setCollectAmount('2000')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              ₹2,000
            </button>
          </div>

          <div className="flex justify-between items-center p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">Remaining After Collection:</span>
            <span
              className={`font-bold ${
                remaining > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              ₹{remaining.toLocaleString('en-IN')}
            </span>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Payment Mode *</label>
            <select
              value={collectMethod}
              onChange={(e) => setCollectMethod(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
              <option value="cash">Cash (रोख)</option>
              <option value="card">Card / POS</option>
              <option value="bank_transfer">Net Banking / NEFT</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
              Receipt / Collection Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Installment collected at front desk"
              value={collectNotes}
              onChange={(e) => setCollectNotes(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={collectingPayment || !collectAmount || parseFloat(collectAmount) <= 0}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-white shadow-lg shadow-emerald-600/30 cursor-pointer disabled:opacity-50"
            >
              {collectingPayment ? 'Recording...' : 'Record Payment & Update Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
