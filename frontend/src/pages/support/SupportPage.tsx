import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LifeBuoy, Plus } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Button, ChoiceChips, EmptyState, ListRow, PageHeader, SearchBox, SkeletonRow, StatusPill, Tabs } from '../../components/ui';
import { formatDate } from '../../lib/formatters';
import { NewTicketSheet } from './NewTicketSheet';
import { TicketSheet } from './TicketSheet';
import { STATUSES, statusPill, type Priority, type Scope, type SupportTicket, type TicketStatus } from './types';
import { useTicketText } from './useTicketText';

/** Gym problems (from members/staff) and questions for the app team, as one simple list. */
export default function SupportPage() {
  const { t } = useTranslation();
  const tx = useTicketText();
  const [scope, setScope] = useState<Scope>('gym_member');
  const [status, setStatus] = useState<TicketStatus | 'all'>('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [q, setQ] = useState('');
  const [list, setList] = useState<SupportTicket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<SupportTicket | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const params: Record<string, string> = { scope };
      if (status !== 'all') params.status = status;
      if (priority !== 'all') params.priority = priority;
      const res = await api.get('/support-tickets', { params });
      setList(res.data.tickets?.data || res.data.tickets || []);
    } catch (err) {
      setError(errorMessage(err));
      setList([]);
    }
  }, [scope, status, priority]);

  useEffect(() => {
    setList(null);
    load();
  }, [load]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return list ?? [];
    return (list ?? []).filter(
      (x) =>
        x.subject.toLowerCase().includes(n) ||
        x.ticket_number.toLowerCase().includes(n) ||
        `${x.member?.first_name ?? ''} ${x.member?.last_name ?? ''}`.toLowerCase().includes(n),
    );
  }, [list, q]);

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('sup.title', 'Complaints & help')}
        subtitle={t('sup.subtitle', 'Gym problems to fix, and questions for the app team')}
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus size={18} /> {t('sup.new', 'New ticket')}
          </Button>
        }
      />

      <Tabs
        ariaLabel={t('sup.title', 'Complaints & help')}
        value={scope}
        onChange={setScope}
        items={[
          { value: 'gym_member', label: t('sup.scope_member', 'Gym problem') },
          { value: 'saas_platform', label: t('sup.scope_app', 'Help from app team') },
        ]}
      />

      <ChoiceChips
        label={t('sup.status', 'Status')}
        value={status}
        onChange={setStatus}
        options={[{ value: 'all' as const, label: t('sup.all', 'All') }, ...STATUSES.map((s) => ({ value: s, label: tx.status(s) }))]}
      />
      <ChoiceChips
        label={t('sup.priority', 'How urgent')}
        value={priority}
        onChange={setPriority}
        options={[
          { value: 'all' as const, label: t('sup.any_urgency', 'Any urgency') },
          { value: 'urgent' as const, label: tx.priority('urgent') },
          { value: 'high' as const, label: tx.priority('high') },
          { value: 'medium' as const, label: tx.priority('medium') },
          { value: 'low' as const, label: tx.priority('low') },
        ]}
      />

      {(list?.length ?? 0) > 6 && <SearchBox value={q} onChange={setQ} placeholder={t('sup.search', 'Search title, number or member')} />}

      {list === null ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy size={28} />}
          title={error ?? t('sup.empty', 'Nothing here')}
          description={
            error ? undefined : t('sup.empty_hint', 'When something breaks or a member complains, note it here so it gets fixed.')
          }
          actionLabel={t('sup.new', 'New ticket')}
          onAction={() => setAdding(true)}
        />
      ) : (
        <div className="ak-card">
          {shown.map((x) => (
            <ListRow
              key={x.id}
              divided
              chevron
              title={x.subject}
              subtitle={[
                x.member ? `${x.member.first_name} ${x.member.last_name ?? ''}`.trim() : x.creator?.name,
                tx.category(x.category),
                x.priority === 'urgent' || x.priority === 'high' ? tx.priority(x.priority) : null,
                formatDate(x.created_at),
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={<StatusPill status={statusPill(x.status)} label={tx.status(x.status)} />}
              onClick={() => setOpen(x)}
            />
          ))}
        </div>
      )}

      <TicketSheet ticket={open} onClose={() => setOpen(null)} onChanged={load} />
      <NewTicketSheet open={adding} scope={scope} onClose={() => setAdding(false)} onSaved={load} />
    </div>
  );
}
