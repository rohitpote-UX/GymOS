import { useTranslation } from 'react-i18next';
import { MessageCircle, Phone } from 'lucide-react';
import { StatusPill } from '../../components/ui';
import { formatDate } from '../../lib/formatters';
import { buildWaUrl, cleanPhone } from '../../lib/whatsapp';
import { daysUntil, type Enquiry } from './types';

interface Props {
  enquiry: Enquiry;
  onOpen: () => void;
  onCalled: () => void;
  onJoin: () => void;
}

/** Name, when to call, and the three things staff actually do: call, WhatsApp, join. */
export function EnquiryRow({ enquiry: e, onOpen, onCalled, onJoin }: Props) {
  const { t, i18n } = useTranslation();
  const open = e.status === 'new' || e.status === 'contacted' || e.status === 'trial_booked';
  const due = daysUntil(e.followup_date);
  const trialIn = daysUntil(e.trial_date);

  const when = (() => {
    if (e.status === 'converted') return <StatusPill status="active" label={t('enq.joined', 'Joined')} />;
    if (e.status === 'lost') return <StatusPill status="frozen" label={t('enq.lost', 'Lost')} />;
    if (e.status === 'trial_booked' && trialIn !== null && trialIn >= 0)
      return (
        <StatusPill
          status="new"
          label={
            trialIn === 0
              ? t('enq.trial_today', 'Trial today')
              : t('enq.trial_on', 'Trial {{date}}', { date: formatDate(e.trial_date!, i18n.language) })
          }
        />
      );
    if (due === null) return null;
    if (due < 0) return <StatusPill status="expired" label={t('enq.call_late', 'Call · late')} />;
    if (due === 0) return <StatusPill status="due" label={t('enq.call_today', 'Call today')} />;
    return <span className="ak-tiny text-ak-muted">{t('enq.call_in', 'Call in {{count}} days', { count: due })}</span>;
  })();

  const btn =
    'inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-xl border border-ak-line bg-ak-surface ak-small font-semibold text-ak-ink hover:bg-ak-sunken';

  return (
    <div className="border-b border-ak-line last:border-b-0 px-4 py-3 space-y-2">
      <button type="button" onClick={onOpen} className="w-full text-left cursor-pointer">
        <div className="flex items-center justify-between gap-2">
          <span className="ak-body font-semibold text-ak-ink truncate">{e.name}</span>
          {when}
        </div>
        <span className="block ak-tiny text-ak-muted truncate">
          {t(`enq.src_${e.source}`, e.source)}
          {e.fitness_goal ? ` · ${t(`enq.goal_${e.fitness_goal}`, e.fitness_goal)}` : ''}
        </span>
      </button>
      {open && (
        <div className="grid grid-cols-3 gap-2">
          <a href={`tel:+${cleanPhone(e.phone)}`} onClick={onCalled} className={btn}>
            <Phone size={16} aria-hidden="true" /> {t('enq.call', 'Call')}
          </a>
          <a
            href={buildWaUrl(e.phone, t('enq.wa_hello', 'Namaste {{name}}, thank you for asking about our gym.', { name: e.name }))}
            target="_blank"
            rel="noopener noreferrer"
            className={btn}
          >
            <MessageCircle size={16} aria-hidden="true" /> WhatsApp
          </a>
          <button type="button" onClick={onJoin} className={`${btn} cursor-pointer`}>
            {t('enq.join', 'Join')}
          </button>
        </div>
      )}
    </div>
  );
}
