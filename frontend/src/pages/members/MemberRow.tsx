import { useTranslation } from 'react-i18next';
import { Dumbbell, MessageCircle, Phone } from 'lucide-react';
import { formatCurrency, formatDate } from '../../lib/formatters';
import { getMemberBadgeLabel, isMemberFrozen } from './memberStatus';
import type { Member } from './types';

interface MemberRowProps {
  member: Member;
  variant: 'mobile' | 'desktop';
  onSelect: (id: number) => void;
  onSendWelcome: (member: Member) => void;
}

export default function MemberRow({ member: m, variant, onSelect, onSendWelcome }: MemberRowProps) {
  const { t, i18n } = useTranslation();
  const hasActivePlan = Boolean(m.active_membership);
  const isFrozen = isMemberFrozen(m);
  const due = Number(m.outstanding_balance || 0);
  const avatarSrc = m.photo_url || m.photo_data;
  const badgeLabel = getMemberBadgeLabel(m);

  if (variant === 'mobile') {
    return (
      <div
        onClick={() => onSelect(m.id)}
        className="p-4 hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors cursor-pointer space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-bold text-xs text-emerald-600 dark:text-emerald-400 overflow-hidden shrink-0">
              {avatarSrc ? (
                <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                `${m.first_name[0]}${m.last_name?.[0] || ''}`
              )}
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {m.first_name} {m.last_name}
              </h4>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{m.member_code}</span>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
              isFrozen
                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                : m.status === 'active'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
            }`}
          >
            {badgeLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none p-2.5 rounded-xl border border-slate-200 dark:border-slate-800/60">
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">Plan</span>
            <span className="text-slate-900 dark:text-white font-medium truncate block">
              {hasActivePlan ? m.active_membership?.plan.name : '—'}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              Exp: {m.active_membership?.end_date ? formatDate(m.active_membership.end_date, i18n.language) : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">Contact / Trainer</span>
            <a
              href={`tel:${m.phone}`}
              onClick={(e) => e.stopPropagation()}
              className="text-emerald-600 dark:text-emerald-400 font-mono text-xs flex items-center gap-1 hover:underline truncate"
            >
              <Phone className="w-3 h-3 shrink-0" />
              {m.phone}
            </a>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate block">
              {m.trainer?.name ? `Coach: ${m.trainer.name}` : 'No trainer'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1" onClick={(e) => e.stopPropagation()}>
          <div>
            {due > 0 ? (
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-mono inline-block">
                {t('dashboard.outstanding_dues', 'Due')}: {formatCurrency(due, i18n.language)}
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Fees Cleared</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onSendWelcome(m)}
              title="WhatsApp"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-emerald-400 border border-slate-300 dark:border-slate-700 text-xs cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </button>
            <button
              onClick={() => onSelect(m.id)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer min-h-[38px] flex items-center justify-center"
            >
              View Details
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <tr
      className="hover:bg-slate-100/80 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
      onClick={() => onSelect(m.id)}
    >
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-bold text-xs text-emerald-600 dark:text-emerald-400 overflow-hidden shrink-0">
            {avatarSrc ? (
              <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
            ) : (
              `${m.first_name[0]}${m.last_name?.[0] || ''}`
            )}
          </div>
          <div>
            <span className="font-semibold text-slate-900 dark:text-white block hover:text-emerald-400 transition-colors">
              {m.first_name} {m.last_name}
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{m.member_code}</span>
          </div>
        </div>
      </td>
      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-mono">{m.phone}</td>
      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
        {m.trainer?.name ? (
          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <Dumbbell className="w-3 h-3" />
            {m.trainer.name}
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 italic">—</span>
        )}
      </td>
      <td className="py-3.5 px-4">
        {hasActivePlan ? (
          <span className="font-medium text-emerald-600 dark:text-emerald-400">{m.active_membership?.plan.name}</span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 italic">—</span>
        )}
      </td>
      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-mono">
        {m.active_membership?.end_date ? formatDate(m.active_membership.end_date, i18n.language) : '—'}
      </td>
      <td className="py-3.5 px-4">
        {due > 0 ? (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-mono">
            {t('dashboard.outstanding_dues', 'Due')}: {formatCurrency(due, i18n.language)}
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 text-[10px] font-medium">Cleared</span>
        )}
      </td>
      <td className="py-3.5 px-4">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
            isFrozen
              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
              : m.status === 'active'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
          }`}
        >
          {badgeLabel}
        </span>
      </td>
      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => onSendWelcome(m)}
            title="Send WhatsApp Welcome"
            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-emerald-400 border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </button>
          <button
            onClick={() => onSelect(m.id)}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold cursor-pointer"
          >
            View
          </button>
        </div>
      </td>
    </tr>
  );
}
