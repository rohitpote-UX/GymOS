import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Sheet, SkeletonRow } from '../../components/ui';
import { formatDateTime } from '../../lib/formatters';
import { STATUSES, TEXTAREA_CLS, type SupportTicket, type TicketStatus } from './types';
import { useTicketText } from './useTicketText';

/** One ticket: what was reported, the conversation, a reply box and the status. */
export function TicketSheet({ ticket, onClose, onChanged }: { ticket: SupportTicket | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const tx = useTicketText();
  const [full, setFull] = useState<SupportTicket | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setFull(null);
    setReply('');
    api
      .get(`/support-tickets/${ticket.id}`)
      .then((res) => setFull(res.data.ticket || ticket))
      .catch(() => setFull(ticket));
  }, [ticket]);

  const send = async () => {
    if (!full || !reply.trim()) return;
    setBusy(true);
    try {
      const res = await api.post(`/support-tickets/${full.id}/messages`, { message: reply.trim() });
      const msg = res.data.ticket_message;
      setFull({ ...full, messages: [...(full.messages || []), ...(msg ? [msg] : [])] });
      setReply('');
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (s: TicketStatus) => {
    if (!full || s === full.status) return;
    try {
      await api.put(`/support-tickets/${full.id}/status`, { status: s });
      setFull({ ...full, status: s });
      toast.success(t('sup.status_saved', 'Status changed'));
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const who = full?.member ? `${full.member.first_name} ${full.member.last_name ?? ''}`.trim() : full?.creator?.name;

  return (
    <Sheet
      open={!!ticket}
      onClose={onClose}
      title={ticket?.subject ?? ''}
      subtitle={ticket ? `#${ticket.ticket_number} · ${tx.category(ticket.category)} · ${tx.priority(ticket.priority)}` : undefined}
    >
      {!full ? (
        <SkeletonRow />
      ) : (
        <div className="space-y-4">
          <ChoiceChips
            label={t('sup.status', 'Status')}
            value={full.status}
            onChange={setStatus}
            options={STATUSES.map((s) => ({ value: s, label: tx.status(s) }))}
          />

          <div className="rounded-2xl bg-ak-sunken p-3 space-y-1">
            <p className="ak-tiny text-ak-muted">
              {who ? `${who} · ` : ''}
              {formatDateTime(full.created_at)}
            </p>
            <p className="ak-body text-ak-ink whitespace-pre-wrap">{full.description}</p>
          </div>

          {(full.messages || []).map((m) => (
            <div key={m.id} className="rounded-2xl border border-ak-line p-3 space-y-1">
              <p className="ak-tiny text-ak-muted">
                {m.user?.name ?? '—'} · {formatDateTime(m.created_at)}
              </p>
              <p className="ak-body text-ak-ink whitespace-pre-wrap">{m.message}</p>
            </div>
          ))}

          <label className="block space-y-1">
            <span className="ak-small font-semibold text-ak-ink">{t('sup.reply', 'Reply')}</span>
            <textarea
              className={TEXTAREA_CLS}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t('sup.reply_ph', 'Write what was done or ask a question')}
            />
          </label>
          <Button size="lg" fullWidth loading={busy} disabled={!reply.trim()} onClick={send}>
            {t('sup.send', 'Send reply')}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
