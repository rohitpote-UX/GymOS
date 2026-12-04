import { Clock } from 'lucide-react';
import type { MemberDetail } from '../types';

interface ExtendSheetProps {
  member: MemberDetail;
  extendDays: number;
  setExtendDays: (days: number) => void;
  extendReason: string;
  setExtendReason: (reason: string) => void;
  saving: boolean;
  onClose: () => void;
  onConfirm: (membershipId: number) => void;
}

export default function ExtendSheet({
  member,
  extendDays,
  setExtendDays,
  extendReason,
  setExtendReason,
  saving,
  onClose,
  onConfirm,
}: ExtendSheetProps) {
  if (!member.active_membership) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          Extend Membership Expiry: {member.first_name}
        </h3>
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              Number of Days to Add *
            </label>
            <input
              type="number"
              min="1"
              max="365"
              value={extendDays}
              onChange={(e) => setExtendDays(parseInt(e.target.value, 10))}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              Reason / Goodwill Note *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Festival complimentary extension"
              value={extendReason}
              onChange={(e) => setExtendReason(e.target.value)}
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
              className="bg-amber-500 hover:bg-amber-600 font-bold px-4 py-2 rounded-xl text-slate-950 cursor-pointer"
            >
              Confirm Extension
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
