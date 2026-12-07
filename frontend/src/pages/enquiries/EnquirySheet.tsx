import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet } from '../../components/ui';
import { formatDate, phoneDisplay } from '../../lib/formatters';
import { dayFromToday, LOST_REASONS, type Enquiry } from './types';

type Mode = 'log' | 'trial' | 'lost' | null;
type Outcome = 'talked' | 'no_answer' | 'call_back';
const NEXT = [1, 3, 7] as const;

interface Props {
  enquiry: Enquiry | null;
  startLogging?: boolean;
  onClose: () => void;
  onChanged: () => void;
  onJoin: (e: Enquiry) => void;
}

/** One enquiry: what happened so far, and log a call / book a trial / mark lost. */
export function EnquirySheet({ enquiry, startLogging, onClose, onChanged, onJoin }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [mode, setMode] = useState<Mode>(null);
  const [outcome, setOutcome] = useState<Outcome>('talked');
  const [note, setNote] = useState('');
  const [nextIn, setNextIn] = useState<number>(3);
  const [trialDate, setTrialDate] = useState(dayFromToday(1));
  const [reason, setReason] = useState<(typeof LOST_REASONS)[number]>('too_expensive');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(startLogging ? 'log' : null);
    setOutcome('talked');
    setNote('');
    setNextIn(3);
    setTrialDate(dayFromToday(1));
  }, [enquiry?.id, startLogging]);

  if (!enquiry) return null;
  const open = ['new', 'contacted', 'trial_booked'].includes(enquiry.status);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const outcomeText: Record<Outcome, string> = {
    talked: t('enq.out_talked', 'Talked'),
    no_answer: t('enq.out_no_answer', 'No answer'),
    call_back: t('enq.out_call_back', 'Asked to call back'),
  };

  const saveLog = () =>
    run(
      () =>
        api.post(`/leads/${enquiry.id}/follow-up`, {
          type: 'call',
          summary: [outcomeText[outcome], note.trim()].filter(Boolean).join(' — '),
          next_followup_date: dayFromToday(nextIn),
        }),
      t('enq.saved', 'Saved'),
    );

  return (
    <Sheet open onClose={onClose} title={enquiry.name} subtitle={phoneDisplay(enquiry.phone)}>
      <div className="space-y-4">
        {enquiry.notes && <p className="ak-small text-ak-ink-2 whitespace-pre-line">{enquiry.notes}</p>}

        {mode === 'log' && (
          <div className="space-y-3 rounded-2xl border border-ak-line p-3">
            <ChoiceChips
              label={t('enq.how_went', 'How did it go?')}
              value={outcome}
              onChange={setOutcome}
              options={(Object.keys(outcomeText) as Outcome[]).map((o) => ({ value: o, label: outcomeText[o] }))}
            />
            <Field label={t('enq.note_optional', 'Note (optional)')} value={note} onChange={(e) => setNote(e.target.value)} />
            <ChoiceChips
              label={t('enq.call_again', 'Call again')}
              value={nextIn}
              onChange={setNextIn}
              options={NEXT.map((n) => ({
                value: n,
                label: n === 1 ? t('enq.tomorrow', 'Tomorrow') : t('enq.in_days', 'In {{count}} days', { count: n }),
              }))}
            />
            <Button size="lg" fullWidth loading={busy} onClick={saveLog}>
              {t('enq.save', 'Save')}
            </Button>
          </div>
        )}

        {mode === 'trial' && (
          <div className="space-y-3 rounded-2xl border border-ak-line p-3">
            <Field
              label={t('enq.trial_date', 'Trial day')}
              type="date"
              value={trialDate}
              min={dayFromToday(0)}
              onChange={(e) => setTrialDate(e.target.value)}
            />
            <Button
              size="lg"
              fullWidth
              loading={busy}
              onClick={() =>
                run(() => api.post(`/leads/${enquiry.id}/book-trial`, { trial_date: trialDate }), t('enq.trial_booked', 'Trial booked'))
              }
            >
              {t('enq.book_trial', 'Book free trial')}
            </Button>
          </div>
        )}

        {mode === 'lost' && (
          <div className="space-y-3 rounded-2xl border border-ak-line p-3">
            <ChoiceChips
              label={t('enq.why_lost', 'Why not joining?')}
              value={reason}
              onChange={setReason}
              options={LOST_REASONS.map((r) => ({ value: r, label: t(`enq.lost_${r}`) }))}
            />
            <Button
              size="lg"
              fullWidth
              variant="danger"
              loading={busy}
              onClick={() =>
                run(() => api.post(`/leads/${enquiry.id}/mark-lost`, { lost_reason: reason }), t('enq.marked_lost', 'Moved to lost'))
              }
            >
              {t('enq.mark_lost', 'Not joining')}
            </Button>
          </div>
        )}

        {open && mode === null && (
          <>
            <Button size="lg" fullWidth onClick={() => onJoin(enquiry)}>
              {t('enq.join_now', 'Join now (take fees)')}
            </Button>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secondary" onClick={() => setMode('log')}>
                {t('enq.log_call', 'Log call')}
              </Button>
              <Button variant="secondary" onClick={() => setMode('trial')}>
                {t('enq.trial', 'Trial')}
              </Button>
              <Button variant="ghost" onClick={() => setMode('lost')}>
                {t('enq.lost', 'Lost')}
              </Button>
            </div>
          </>
        )}

        {(enquiry.followups?.length ?? 0) > 0 && (
          <div className="space-y-1">
            <p className="ak-small font-semibold text-ak-ink-2">{t('enq.history', 'What happened')}</p>
            <ul className="divide-y divide-ak-line">
              {enquiry.followups!.map((f) => (
                <li key={f.id} className="py-2">
                  <p className="ak-small text-ak-ink">{f.summary}</p>
                  <p className="ak-tiny text-ak-muted">
                    {formatDate(f.followup_date, lang)}
                    {f.user?.name ? ` · ${f.user.name}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Sheet>
  );
}
