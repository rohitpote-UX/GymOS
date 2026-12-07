import { useTranslation } from 'react-i18next';
import { MessageCircle, Phone } from 'lucide-react';
import { IconButton, StatusPill } from '../../components/ui';
import { money, phoneDisplay } from '../../lib/formatters';
import { getMemberInitials, resolveMemberStatus } from './memberStatus';
import type { MemberListItem } from './types';

interface MemberRowProps {
  member: MemberListItem;
  selected?: boolean;
  onSelect: (id: number) => void;
  onSendWhatsApp: (member: MemberListItem) => void;
}

export default function MemberRow({ member: m, selected = false, onSelect, onSendWhatsApp }: MemberRowProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const due = Number(m.due ?? m.outstanding_balance ?? 0);
  const statusInfo = resolveMemberStatus(m);
  const initials = getMemberInitials(m.first_name, m.last_name, m.name);

  const line2Parts: string[] = [];
  if (m.plan_name) {
    line2Parts.push(m.plan_name);
    if (m.valid_today && m.days_left >= 0) {
      line2Parts.push(t('members.days_left_label', { count: m.days_left }));
    }
  } else {
    line2Parts.push(t('members.no_plan'));
    line2Parts.push(phoneDisplay(m.phone));
  }

  const pillLabel = due > 0
    ? t('members.due_amount', { amount: money(due, lang) })
    : statusInfo.daysLeft !== undefined
    ? t(statusInfo.labelKey, { count: statusInfo.daysLeft })
    : t(statusInfo.labelKey);

  return (
    <div
      onClick={() => onSelect(m.id)}
      className={[
        'min-h-[68px] px-3.5 py-2.5 flex items-center gap-3 transition-colors cursor-pointer select-none',
        selected ? 'bg-ak-sunken' : 'hover:bg-ak-sunken',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(m.id);
        }}
        className="min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
      >
      <div className="w-11 h-11 rounded-full bg-ak-sunken border border-ak-line flex items-center justify-center ak-small font-bold text-ak-ink overflow-hidden shrink-0">
        {m.photo_url ? (
          <img src={m.photo_url} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="ak-body font-semibold text-ak-ink truncate leading-tight">
          {m.name}
        </div>
        <div className="ak-tiny text-ak-muted truncate mt-0.5 tabular-nums">
          {line2Parts.join(' · ')}
        </div>
      </div>
      </button>

      <div className="shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <StatusPill status={due > 0 ? 'due' : statusInfo.kind} label={pillLabel} className="mr-0.5" />

        <a
          href={`tel:${m.phone}`}
          aria-label={t('members.call')}
          title={phoneDisplay(m.phone)}
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-ak-ink-2 hover:bg-ak-sunken hover:text-ak-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red"
        >
          <Phone className="w-4 h-4" aria-hidden="true" />
        </a>

        <IconButton
          label={t('members.whatsapp')}
          icon={<MessageCircle className="w-4 h-4" />}
          onClick={() => onSendWhatsApp(m)}
        />
      </div>
    </div>
  );
}
