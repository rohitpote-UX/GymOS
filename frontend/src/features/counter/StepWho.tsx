import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, ScanLine } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { EmptyState, IconButton, ListRow, SearchBox, SkeletonRow } from '../../components/ui';
import { toast } from '../../components/feedback/feedbackStore';
import { CameraScanner } from '../scanner/CameraScanner';
import { money, phoneDisplay } from '../../lib/formatters';
import type { CounterMemberSummary } from './types';

interface StepWhoProps {
  recentToday: Array<{ id: number; name: string; member_code: string }>;
  onSelectMember: (member: CounterMemberSummary) => void;
}

export default function StepWho({ recentToday, onSelectMember }: StepWhoProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CounterMemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const onScan = async (code: string) => {
    setScanning(false);
    try {
      const res = await api.post<{ member: CounterMemberSummary }>('/attendance/resolve-pass', { pass_payload: code });
      onSelectMember(res.data.member);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const delay = query.trim() ? 200 : 0;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ per_page: '12' });
        if (query.trim()) params.set('search', query.trim());
        const res = await api.get<{ data: CounterMemberSummary[] }>(`/members?${params.toString()}`, {
          signal: controller.signal,
        });
        setResults(res.data?.data || []);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'CanceledError') {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2 items-stretch">
        <div className="flex-1 min-w-0">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t('counter.search_placeholder')}
            loading={loading}
            autoFocus
          />
        </div>
        <IconButton
          label={t('checkin.scan_pass', 'Scan pass')}
          icon={<ScanLine className="w-5 h-5" />}
          variant="surface"
          size="md"
          onClick={() => setScanning(true)}
        />
      </div>
      <CameraScanner open={scanning} onClose={() => setScanning(false)} onCode={onScan} onManual={onScan} />

      {!query.trim() && recentToday.length > 0 && (
        <div className="space-y-2">
          <div className="ak-tiny font-semibold text-ak-muted">{t('counter.recent_today')}</div>
          <div className="flex flex-wrap gap-2">
            {recentToday.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() =>
                  onSelectMember({
                    id: chip.id,
                    first_name: chip.name,
                    member_code: chip.member_code,
                    phone: '',
                  })
                }
                className="min-h-[44px] px-3.5 rounded-full bg-ak-surface border border-ak-line hover:bg-ak-sunken text-ak-ink ak-small font-semibold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span className="truncate max-w-[160px]">{chip.name}</span>
                <span className="ak-tiny text-ak-muted font-mono">{chip.member_code}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        {loading && results.length === 0 ? (
          <>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </>
        ) : results.length === 0 ? (
          <EmptyState title={t('counter.no_members')} />
        ) : (
          results.map((m) => {
            const fullName = m.name || `${m.first_name} ${m.last_name || ''}`.trim();
            const due = Number(m.due ?? m.outstanding_balance ?? 0);
            return (
              <ListRow
                key={m.id}
                onClick={() => onSelectMember(m)}
                leading={
                  <div className="w-10 h-10 rounded-full bg-ak-sunken border border-ak-line flex items-center justify-center ak-small font-bold text-ak-ink shrink-0">
                    {fullName.slice(0, 2).toUpperCase()}
                  </div>
                }
                title={fullName}
                subtitle={
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="font-mono">{m.member_code}</span>
                    <span>·</span>
                    <span>{phoneDisplay(m.phone)}</span>
                  </span>
                }
                trailing={
                  <div className="flex items-center gap-2">
                    {due > 0 && (
                      <span className="ak-tiny font-bold px-2.5 py-1 rounded-full bg-ak-amber-tint text-[var(--ak-amber-pill-ink)] tabular-nums">
                        {money(due, lang)}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />
                  </div>
                }
              />
            );
          })
        )}
      </div>
    </div>
  );
}
