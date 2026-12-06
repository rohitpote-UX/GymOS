import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Check,
  Clock,
  MessageCircle,
  PhoneOff,
  RefreshCw,
  SkipForward,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/formatters';
import { Button, Card, Sheet, SkeletonCard, StatusPill, SuccessTick } from '../../components/ui';
import { formatReminderReason } from './messages';
import { useReminderRun } from './useReminderRun';

interface Props {
  focusMemberId?: number | null;
}

export const ReminderRun: React.FC<Props> = ({ focusMemberId }) => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const run = useReminderRun(user?.gym?.id, focusMemberId);

  const [draftMessage, setDraftMessage] = useState('');

  useEffect(() => {
    setDraftMessage(run.currentItem?.message || '');
  }, [run.currentItem?.member_id, run.currentItem?.message]);

  const progressPct =
    run.total > 0 ? Math.min(100, Math.round((run.doneToday / run.total) * 100)) : 0;

  const initials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'M';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  return (
    <div className="space-y-4">
      {/* Honest 7-day attribution metric */}
      <Card variant="surface" padding="sm" className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-ak-green-tint text-ak-green flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <span className="ak-small text-ak-ink-2">
            {t(
              'reminders.attributed_7d_label',
              '₹ received within 7 days of a reminder, this month'
            )}
          </span>
        </div>
        <span className="ak-h2 tabular-nums text-ak-ink shrink-0">
          {money(run.attributedRevenue7d, i18n.language)}
        </span>
      </Card>

      {run.error && (
        <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{run.error}</span>
        </div>
      )}

      {run.loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <>
          {/* Progress Header */}
          <Card variant="surface" padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="ak-h2 text-ak-ink">
                  {run.items.length > 0
                    ? t('reminders.people_to_message', {
                        count: run.items.length,
                        defaultValue: `${run.items.length} people to message today`,
                      })
                    : t('reminders.no_one_to_message', 'No one to message today')}
                </h2>
                {run.total > 0 && (
                  <p className="ak-small text-ak-muted tabular-nums mt-0.5">
                    {run.doneToday} / {run.total}
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={run.refresh}
                icon={<RefreshCw className="w-4 h-4" />}
              >
                {t('common.refresh', 'Refresh')}
              </Button>
            </div>

            {run.total > 0 && (
              <div className="w-full h-2.5 rounded-full bg-ak-sunken overflow-hidden">
                <div
                  className="h-full bg-ak-red-solid rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </Card>

          {/* Current Person Card OR Finish State */}
          {run.currentItem ? (
            <Card variant="surface" padding="lg" className="space-y-4">
              <div className="flex items-center gap-3.5">
                {run.currentItem.photo_url ? (
                  <img
                    src={run.currentItem.photo_url}
                    alt={run.currentItem.member_name}
                    className="w-12 h-12 rounded-full object-cover border border-ak-line shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-ak-red-tint text-ak-red font-bold ak-body flex items-center justify-center shrink-0">
                    {initials(run.currentItem.member_name)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="ak-h2 text-ak-ink truncate">{run.currentItem.member_name}</h3>
                    <span className="font-mono ak-tiny text-ak-muted">
                      {run.currentItem.member_code}
                    </span>
                  </div>
                  <div className="mt-1">
                    <StatusPill
                      status={run.currentItem.rule_key.startsWith('due') ? 'due' : 'ending'}
                      label={formatReminderReason(t, run.currentItem.reason)}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="ak-small font-semibold text-ak-ink-2 block">
                  {t(
                    'reminders.edit_before_sending',
                    'Edit message for this send only'
                  )}
                </label>
                <textarea
                  rows={4}
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-ak-sunken border border-ak-line text-sm text-ak-ink focus:outline-none focus:border-ak-red"
                />
              </div>

              <div className="space-y-2 pt-1">
                <Button
                  size="lg"
                  fullWidth
                  loading={run.opening}
                  onClick={() => run.openCurrentWhatsApp(draftMessage)}
                  icon={<MessageCircle className="w-5 h-5" />}
                >
                  {t('reminders.open_whatsapp', 'Open WhatsApp')}
                </Button>

                <Button
                  variant="ghost"
                  fullWidth
                  disabled={run.opening}
                  onClick={run.skipWithoutOpening}
                  icon={<SkipForward className="w-4 h-4" />}
                >
                  {t('reminders.no_skip', 'No, skip')}
                </Button>
              </div>
            </Card>
          ) : (
            <Card variant="surface" padding="lg" className="text-center space-y-3">
              <div className="flex justify-center">
                <SuccessTick
                  title={
                    run.sentCount + run.skippedCount > 0
                      ? t('reminders.run_done_summary', {
                          sent: run.sentCount,
                          skipped: run.skippedCount,
                          defaultValue: `Done. ${run.sentCount} sent, ${run.skippedCount} skipped.`,
                        })
                      : t('reminders.no_one_to_message', 'No one to message today')
                  }
                />
              </div>
            </Card>
          )}
        </>
      )}

      {/* Confirmation Sheet on return from WhatsApp */}
      <Sheet
        open={run.showConfirmSheet}
        onClose={() => run.setShowConfirmSheet(false)}
        title={t('reminders.did_you_send', 'Did you send it?')}
        subtitle={run.currentItem?.member_name}
      >
        <div className="space-y-2.5">
          <Button
            size="lg"
            fullWidth
            loading={run.submittingResult}
            onClick={() => run.submitResult('confirmed')}
            icon={<Check className="w-5 h-5" />}
          >
            {t('reminders.yes_sent', 'Yes, sent')}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={run.submittingResult}
            onClick={() => run.submitResult('skipped')}
            icon={<SkipForward className="w-4 h-4" />}
          >
            {t('reminders.no_skip', 'No, skip')}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={run.submittingResult}
            onClick={() => run.submitResult('later')}
            icon={<Clock className="w-4 h-4" />}
          >
            {t('reminders.later', 'Later')}
          </Button>
          <Button
            variant="danger"
            fullWidth
            disabled={run.submittingResult}
            onClick={() => run.submitResult('wrong_number')}
            icon={<PhoneOff className="w-4 h-4" />}
          >
            {t('reminders.wrong_number', 'Wrong number')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
};

export default ReminderRun;
