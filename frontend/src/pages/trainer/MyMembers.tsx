import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CheckSquare, Plus } from 'lucide-react';
import { formatDate } from '../../lib/formatters';
import { Button, Card, EmptyState, ListRow, SearchBox, StatusPill, Tabs } from '../../components/ui';
import type { EnrichedMember } from './useTrainer';

export type MemberFilter = 'all' | 'no_plan' | 'ending' | 'absent' | 'stalled';

interface Props {
  members: EnrichedMember[];
  onSelectMember: (m: EnrichedMember) => void;
  onAssignBulk?: (memberIds: number[]) => void;
}

export const MyMembers: React.FC<Props> = ({ members, onSelectMember, onAssignBulk }) => {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<MemberFilter>('all');
  const [search, setSearch] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const plus7Iso = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);

  const isNoPlan = (m: EnrichedMember) => !m.has_workout || !m.has_diet;
  const isEnding = (m: EnrichedMember) =>
    Boolean(m.plan_ends_on && m.plan_ends_on >= todayIso && m.plan_ends_on <= plus7Iso);
  const isAbsent = (m: EnrichedMember) =>
    m.days_absent === null || m.days_absent === undefined || m.days_absent >= 5;
  const isStalled = (m: EnrichedMember) =>
    m.weight_change_30d === null || m.weight_change_30d === undefined || m.weight_change_30d === 0;

  const counts = useMemo(
    () => ({
      all: members.length,
      no_plan: members.filter(isNoPlan).length,
      ending: members.filter(isEnding).length,
      absent: members.filter(isAbsent).length,
      stalled: members.filter(isStalled).length,
    }),
    [members]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (q) {
        const hay = `${m.first_name} ${m.last_name || ''} ${m.phone || ''} ${m.member_code || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'no_plan') return isNoPlan(m);
      if (filter === 'ending') return isEnding(m);
      if (filter === 'absent') return isAbsent(m);
      if (filter === 'stalled') return isStalled(m);
      return true;
    });
  }, [members, filter, search]);

  const toggleId = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const statusText = (m: EnrichedMember) => {
    const parts: string[] = [];
    if (!m.has_workout && !m.has_diet) parts.push(t('trainer.no_plan', 'No plan'));
    else if (!m.has_workout) parts.push(t('trainer.no_workout', 'No workout'));
    else if (!m.has_diet) parts.push(t('trainer.no_diet', 'No diet'));

    if (m.days_absent !== null && m.days_absent !== undefined && m.days_absent >= 5) {
      parts.push(t('trainer.absent_days', 'Absent {{days}} days', { days: m.days_absent }));
    }
    if (m.weight_change_30d !== null && m.weight_change_30d !== undefined && m.weight_change_30d !== 0) {
      const sign = m.weight_change_30d > 0 ? '+' : '';
      parts.push(`${sign}${m.weight_change_30d} kg`);
    } else if (isEnding(m) && m.plan_ends_on) {
      parts.push(`${t('trainer.plan_ends', 'Ends')} ${formatDate(m.plan_ends_on, i18n.language)}`);
    }
    return parts.join(' · ') || m.active_membership?.plan?.name || m.phone;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="w-full sm:w-72">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('common.search', 'Search member name or phone')}
          />
        </div>
        {onAssignBulk && members.length > 0 && (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<CheckSquare className="w-4 h-4" />}
              onClick={() => {
                setSelecting((s) => !s);
                setSelectedIds([]);
              }}
            >
              {selecting ? t('common.cancel', 'Cancel') : t('trainer.select_many', 'Select')}
            </Button>
            {selecting && selectedIds.length > 0 && (
              <Button
                size="sm"
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => onAssignBulk(selectedIds)}
              >
                {t('trainer.give_plan', 'Give plan')} ({selectedIds.length})
              </Button>
            )}
          </div>
        )}
      </div>

      <Tabs
        value={filter}
        onChange={(v) => setFilter(v as MemberFilter)}
        items={[
          { value: 'all', label: t('udhar.all', 'All'), count: counts.all },
          { value: 'no_plan', label: t('trainer.filter_no_plan', 'No plan'), count: counts.no_plan },
          { value: 'ending', label: t('trainer.filter_ending', 'Plan ending'), count: counts.ending },
          { value: 'absent', label: t('trainer.filter_absent', 'Absent'), count: counts.absent },
          { value: 'stalled', label: t('trainer.filter_stalled', 'Not progressing'), count: counts.stalled },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState
          title={t('trainer.my_members', 'My members')}
          description={t('common.no_data', 'No members in this view')}
        />
      ) : (
        <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
          {visible.map((m) => {
            const name = `${m.first_name} ${m.last_name || ''}`.trim();
            const initials = `${m.first_name?.[0] || ''}${m.last_name?.[0] || ''}`.toUpperCase() || 'M';
            const checked = selectedIds.includes(m.id);
            const missingAny = isNoPlan(m);

            return (
              <ListRow
                key={m.id}
                onClick={() => (selecting ? toggleId(m.id) : onSelectMember(m))}
                chevron={!selecting}
                leading={
                  selecting ? (
                    <span
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        checked ? 'bg-ak-red-solid border-ak-red-solid text-white' : 'border-ak-line bg-ak-sunken text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </span>
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-ak-sunken text-ak-ink font-bold ak-body-sm flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )
                }
                title={name}
                subtitle={statusText(m)}
                trailing={
                  missingAny ? (
                    <StatusPill status="due" label={t('trainer.no_plan', 'No plan')} />
                  ) : m.last_weight ? (
                    <span className="ak-small text-ak-muted tabular-nums">{m.last_weight} kg</span>
                  ) : undefined
                }
              />
            );
          })}
        </Card>
      )}
    </div>
  );
};

export default MyMembers;
