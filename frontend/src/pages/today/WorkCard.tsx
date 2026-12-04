import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Check, MessageCircle, Phone, Receipt, RotateCw } from 'lucide-react';
import { money, relativeDay, shortDate } from '../../lib/formatters';
import { Button, Card, IconButton } from '../../components/ui';
import type { TodayWorkItem } from './useToday';

interface WorkCardProps {
  item: TodayWorkItem;
  onDone: (item: TodayWorkItem) => void;
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GY';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildReason(item: TodayWorkItem, lang: string, t: TFunction): string {
  switch (item.type) {
    case 'dues_overdue': {
      const amt = item.amount ? money(item.amount, lang) : '₹0';
      if (item.date) {
        return t('today.reason_due', { amount: amt, date: shortDate(item.date, lang) });
      }
      return t('today.reason_due_short', { amount: amt });
    }
    case 'expiring_membership':
      return t('today.reason_ending', { when: item.date ? relativeDay(item.date, lang) : '' });
    case 'expired_membership':
      return t('today.reason_expired', { when: item.date ? relativeDay(item.date, lang) : '' });
    case 'absent_member':
      return t('today.reason_absent');
    case 'birthday_today':
      return t('today.reason_birthday');
    case 'lead_followup':
      return t('today.reason_lead');
    default:
      return item.title;
  }
}

export function WorkCard({ item, onDone }: WorkCardProps) {
  const { t, i18n } = useTranslation();
  const reason = buildReason(item, i18n.language, t);
  const digits = (item.phone || '').replace(/\D/g, '');
  const waPhone = digits.length === 10 ? `91${digits}` : digits;

  const avatarTone =
    item.severity === 'critical'
      ? 'bg-ak-danger-tint text-[var(--ak-danger-pill-ink)]'
      : item.severity === 'warning'
        ? 'bg-ak-amber-tint text-[var(--ak-amber-pill-ink)]'
        : 'bg-ak-sunken text-ak-ink-2';

  const renderPrimaryAction = () => {
    if (item.action === 'take_fee') {
      const to = item.member_id ? `/payments?action=new&member_id=${item.member_id}` : '/payments?action=new';
      return (
        <Link to={to}>
          <Button variant="primary" size="sm" icon={<Receipt className="w-4 h-4" />}>
            {t('today.act_take_fee')}
          </Button>
        </Link>
      );
    }

    if (item.action === 'renew') {
      // Members.tsx does not yet handle ?action=renew (Phase 08); deep-link search opens the member directly
      const q = encodeURIComponent(item.member_code || item.member_name);
      return (
        <Link to={`/members?search=${q}`}>
          <Button variant="secondary" size="sm" icon={<RotateCw className="w-4 h-4" />}>
            {t('today.act_renew')}
          </Button>
        </Link>
      );
    }

    if (item.action === 'remind' && waPhone) {
      const text = encodeURIComponent(t('today.birthday_msg', { name: item.member_name }));
      return (
        <a href={`https://wa.me/${waPhone}?text=${text}`} target="_blank" rel="noreferrer">
          <Button variant="secondary" size="sm" icon={<MessageCircle className="w-4 h-4" />}>
            {t('today.act_remind')}
          </Button>
        </a>
      );
    }

    if (digits) {
      return (
        <a href={`tel:${digits}`}>
          <Button variant="secondary" size="sm" icon={<Phone className="w-4 h-4" />}>
            {t('today.act_call')}
          </Button>
        </a>
      );
    }

    return (
      <Link to="/action-center">
        <Button variant="secondary" size="sm">{t('shell.open_outbox')}</Button>
      </Link>
    );
  };

  return (
    <Card padding="sm" className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          aria-hidden="true"
          className={['w-11 h-11 rounded-full font-bold ak-small flex items-center justify-center shrink-0', avatarTone].join(' ')}
        >
          {initialsFor(item.member_name)}
        </div>
        <div className="min-w-0">
          <div className="ak-body font-semibold text-ak-ink truncate">{item.member_name}</div>
          <div className="ak-tiny text-ak-muted truncate mt-0.5 tabular-nums">{reason}</div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {renderPrimaryAction()}
        <IconButton
          label={t('today.done')}
          variant="sunken"
          icon={<Check className="w-4 h-4 text-ak-green" />}
          onClick={() => onDone(item)}
        />
      </div>
    </Card>
  );
}
