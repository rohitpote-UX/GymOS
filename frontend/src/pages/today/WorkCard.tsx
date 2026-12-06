import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Check, ClipboardList, MessageCircle, Package, Phone, Receipt, RotateCw, UserPlus } from 'lucide-react';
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

function isDatePast(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (isNaN(parsed.getTime())) return false;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return parsed.getTime() < todayStart.getTime();
}

function buildReason(item: TodayWorkItem, lang: string, t: TFunction): string | null {
  switch (item.type) {
    case 'dues_overdue':
    case 'overdue_payment': {
      if (item.amount !== null && item.amount > 0) {
        const amt = money(item.amount, lang);
        return item.date
          ? t('today.reason_due', { amount: amt, date: shortDate(item.date, lang) })
          : t('today.reason_due_short', { amount: amt });
      }
      return t('today.reason_store_due');
    }
    case 'expiring_membership':
      if (isDatePast(item.date)) {
        return t('today.reason_expired', { when: item.date ? relativeDay(item.date, lang) : '' });
      }
      return t('today.reason_ending', { when: item.date ? relativeDay(item.date, lang) : '' });
    case 'expired_membership':
      return t('today.reason_expired', { when: item.date ? relativeDay(item.date, lang) : '' });
    case 'absent_member':
      return t('today.reason_absent');
    case 'birthday_today':
      return t('today.reason_birthday');
    case 'lead_followup':
    case 'uncontacted_lead':
      return t('today.reason_lead_today');
    case 'low_stock':
      return t('today.reason_low_stock');
    case 'expiring_product':
      return t('today.reason_expiring_product');
    default:
      return null;
  }
}

export function WorkCard({ item, onDone }: WorkCardProps) {
  const { t, i18n } = useTranslation();
  const reason = buildReason(item, i18n.language, t);
  const digits = (item.phone || '').replace(/\D/g, '');
  const waPhone = digits.length === 10 ? `91${digits}` : digits;

  const isStock = item.subject_kind === 'stock' || item.type === 'low_stock' || item.type === 'expiring_product';
  const isLead = item.subject_kind === 'lead' || item.type === 'lead_followup' || item.type === 'uncontacted_lead';
  const isPerson = item.subject_kind === 'member' || (
    !isStock && !isLead && [
      'dues_overdue', 'overdue_payment', 'expiring_membership', 'expired_membership', 'absent_member', 'birthday_today',
    ].includes(item.type)
  );

  const avatarTone =
    item.severity === 'critical'
      ? 'bg-ak-danger-tint text-[var(--ak-danger-pill-ink)]'
      : item.severity === 'warning'
        ? 'bg-ak-amber-tint text-[var(--ak-amber-pill-ink)]'
        : 'bg-ak-sunken text-ak-ink-2';

  const renderLeadingBadge = () => {
    if (isStock) return <Package className="w-5 h-5" aria-hidden="true" />;
    if (isLead) return <UserPlus className="w-5 h-5" aria-hidden="true" />;
    if (!isPerson) return <ClipboardList className="w-5 h-5" aria-hidden="true" />;
    return initialsFor(item.member_name);
  };

  const renderPrimaryAction = () => {
    if (item.action === 'take_fee') {
      const to = item.member_id ? `/counter?member_id=${item.member_id}&mode=due` : '/counter?mode=due';
      return (
        <Link to={to}>
          <Button variant="primary" size="sm" icon={<Receipt className="w-4 h-4" />}>
            {t('today.act_take_fee')}
          </Button>
        </Link>
      );
    }

    if (item.action === 'renew') {
      const to = item.member_id
        ? `/counter?member_id=${item.member_id}&mode=renew`
        : `/members?search=${encodeURIComponent(item.member_code || item.member_name)}`;
      return (
        <Link to={to}>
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

    const openTarget = isStock ? '/inventory' : isLead ? '/leads' : '/action-center';
    return (
      <Link to={openTarget}>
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
          {renderLeadingBadge()}
        </div>
        <div className="min-w-0">
          <div className="ak-body font-semibold text-ak-ink truncate">{item.member_name}</div>
          {reason && <div className="ak-tiny text-ak-muted truncate mt-0.5 tabular-nums">{reason}</div>}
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
