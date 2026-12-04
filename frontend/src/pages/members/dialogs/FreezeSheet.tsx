import { PauseCircle } from 'lucide-react';
import type { MemberDetail } from '../types';

interface FreezeSheetProps {
  member: MemberDetail;
  freezeDays: number;
  setFreezeDays: (days: number) => void;
  freezeReason: string;
  setFreezeReason: (reason: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function FreezeSheet({
  member,
  freezeDays,
  setFreezeDays,
  freezeReason,
  setFreezeReason,
  saving,
  onClose,
  onConfirm,
}: FreezeSheetProps) {
  if (!member.active_membership) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
          <PauseCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          Freeze Membership: {member.first_name}
        </h3>
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              Freeze Duration (Days) *
            </label>
            <input
              type="number"
              min="1"
              max="180"
              value={freezeDays}
              onChange={(e) => setFreezeDays(parseInt(e.target.value, 10))}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              Reason for Freezing *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Vacation, injury recovery..."
              value={freezeReason}
              onChange={(e) => setFreezeReason(e.target.value)}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={onClose}
              className="px-4 py-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(member.active_membership!.id)}
              disabled={saving}
              className="bg-blue-500 hover:bg-blue-600 font-bold px-4 py-2 rounded-xl text-white cursor-pointer"
            >
              Confirm Freeze
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
