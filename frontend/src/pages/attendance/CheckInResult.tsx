import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, LogOut, XCircle } from 'lucide-react';
import { Button } from '../../components/ui';
import { money, shortDate } from '../../lib/formatters';
import type { DeskResult } from './hooks/useCheckIn';

export interface CheckInResultProps {
  result: DeskResult;
  onClose: () => void;
  onCheckOut?: (logId: number) => void;
  onAllowOnce?: (result: DeskResult) => void;
  /** Kiosk: no money buttons, bigger text, closes by itself. */
  kiosk?: boolean;
  /** Auto close after ms (0 = stay). Defaults to 2500 for ok, 6000 otherwise. */
  autoCloseMs?: number;
}

const TONE = {
  ok: { box: 'bg-ak-green-tint border-ak-green/40', icon: 'text-ak-green' },
  warn: { box: 'bg-ak-amber-tint border-ak-amber/40', icon: 'text-ak-amber' },
  blocked: { box: 'bg-ak-danger-tint border-ak-danger/40', icon: 'text-ak-danger' },
  inside: { box: 'bg-ak-sunken border-ak-line', icon: 'text-ak-ink-2' },
};

/** Big, simple check-in answer readable at arm's length: green (welcome), amber (watch), red (stop). */
export function CheckInResult({ result, onClose, onCheckOut, onAllowOnce, kiosk = false, autoCloseMs }: CheckInResultProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.language;
  const tone = TONE[result.state];
  const wait = autoCloseMs ?? (result.state === 'ok' ? 2500 : 6000);

  useEffect(() => {
    if (result.state === 'ok' && 'vibrate' in navigator) navigator.vibrate?.(60);
    if (!wait) return undefined;
    const id = window.setTimeout(onClose, wait);
    return () => window.clearTimeout(id);
  }, [result, wait, onClose]);

  const Icon = result.state === 'ok' ? CheckCircle2 : result.state === 'blocked' ? XCircle : result.state === 'inside' ? LogOut : AlertTriangle;

  const headline =
    result.state === 'inside'
      ? t('checkin.already_inside', '{{name}} is already inside since {{time}}', { name: result.first_name, time: result.check_in_time || '' })
      : result.state === 'blocked'
        ? result.reason === 'frozen'
          ? t('checkin.frozen', "{{name}}'s membership is on hold", { name: result.first_name })
          : result.reason === 'not_started'
            ? t('checkin.not_started', "{{name}}'s membership has not started yet", { name: result.first_name })
            : result.end_date
              ? t('checkin.expired_on', "{{name}}'s membership ended on {{date}}", { name: result.first_name, date: shortDate(result.end_date, lang) })
              : t('checkin.no_plan', '{{name}} has no active membership', { name: result.first_name })
        : t('checkin.welcome', 'Welcome, {{name}}', { name: result.first_name });

  const lines: string[] = [];
  if (result.state !== 'blocked' && result.state !== 'inside') {
    lines.push(
      result.last_day
        ? t('checkin.last_day', 'Today is the last day of the membership')
        : t('checkin.days_left', '{{count}} days left', { count: result.days_left })
    );
  }
  if (result.due > 0) lines.push(t('checkin.due_line', '{{amount}} due', { amount: money(result.due, lang) }));
  if (result.plan_name && result.state !== 'inside') lines.push(result.plan_name);

  return (
    <div
      className={['rounded-[1.25rem] border p-5 sm:p-6 flex flex-col gap-4', tone.box].join(' ')}
      role="status"
      aria-live="assertive"
    >
      <div className="flex items-center gap-4">
        {result.photo_url ? (
          <img
            src={result.photo_url}
            alt=""
            className={[
              'rounded-2xl object-cover shrink-0 border border-ak-line',
              result.needs_photo_check ? 'w-28 h-28' : 'w-16 h-16',
            ].join(' ')}
          />
        ) : (
          <Icon className={['shrink-0', kiosk ? 'w-16 h-16' : 'w-12 h-12', tone.icon].join(' ')} aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className={[kiosk ? 'text-3xl' : 'text-2xl', 'font-extrabold text-ak-ink leading-tight'].join(' ')}>{headline}</p>
          {lines.length > 0 && <p className="ak-body text-ak-ink-2 mt-1">{lines.join(' · ')}</p>}
          <p className="ak-small text-ak-muted mt-0.5">{result.member_code}</p>
        </div>
      </div>

      {result.needs_photo_check && !kiosk && (
        <p className="ak-small font-semibold text-ak-ink">
          {t('checkin.photo_check', 'Old pass: is this the person in the photo?')}
        </p>
      )}

      {!kiosk && (
        <div className="flex flex-wrap gap-2">
          {result.state === 'blocked' && (
            <>
              <Button onClick={() => navigate(`/counter?member_id=${result.member_id}&mode=renew`)}>
                {t('checkin.renew', 'Renew')}
              </Button>
              {onAllowOnce && (
                <Button variant="secondary" onClick={() => onAllowOnce(result)}>
                  {t('checkin.allow_once', 'Allow once')}
                </Button>
              )}
            </>
          )}
          {result.state !== 'blocked' && result.due > 0 && (
            <Button variant="secondary" onClick={() => navigate(`/counter?member_id=${result.member_id}&mode=due`)}>
              {t('checkin.take_fee', 'Take fee')}
            </Button>
          )}
          {result.state === 'inside' && result.log_id && onCheckOut && (
            <Button variant="secondary" onClick={() => onCheckOut(result.log_id as number)}>
              {t('checkin.check_out', 'Check out')}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>{t('checkin.next', 'Next')}</Button>
        </div>
      )}
    </div>
  );
}
