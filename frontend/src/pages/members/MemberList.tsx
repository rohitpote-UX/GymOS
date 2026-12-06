import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Phone, Plus, Users } from 'lucide-react';
import {
  Button, Card, type Column, DataTable, EmptyState, IconButton, SkeletonRow, StatusPill,
} from '../../components/ui';
import { money, phoneDisplay, shortDate } from '../../lib/formatters';
import MemberRow from './MemberRow';
import { getMemberInitials, resolveMemberStatus } from './memberStatus';
import type { MemberFilterKey, MemberListItem } from './types';

interface MemberListProps {
  members: MemberListItem[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  filter: MemberFilterKey;
  search: string;
  selectedMemberId: number | null;
  canManage: boolean;
  onSelectMember: (id: number) => void;
  onSendWhatsApp: (member: MemberListItem) => void;
  onOpenAddModal: () => void;
  onClearFilters: () => void;
  onLoadMore: () => void;
}

export default function MemberList({
  members,
  loading,
  loadingMore,
  hasMore,
  filter,
  search,
  selectedMemberId,
  canManage,
  onSelectMember,
  onSendWhatsApp,
  onOpenAddModal,
  onClearFilters,
  onLoadMore,
}: MemberListProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMore || loading || loadingMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) onLoadMore();
    }, { rootMargin: '180px' });
    obs.observe(node);
    return () => obs.disconnect();
  }, [hasMore, loading, loadingMore, onLoadMore]);

  if (loading && members.length === 0) {
    return (
      <Card padding="none" className="divide-y divide-ak-line">
        <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
      </Card>
    );
  }

  if (members.length === 0) {
    if (search.trim()) {
      return (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title={t('members.empty_search_title')}
          description={t('members.empty_search_desc')}
          action={<Button variant="secondary" onClick={onClearFilters}>{t('members.clear_filters')}</Button>}
        />
      );
    }

    const emptyTitles: Record<MemberFilterKey, { title: string; desc?: string }> = {
      all: { title: t('members.empty_title'), desc: t('members.empty_desc') },
      due: { title: t('members.empty_due_title'), desc: t('members.empty_due_desc') },
      ending: { title: t('members.empty_ending_title') },
      expired: { title: t('members.empty_expired_title') },
      absent: { title: t('members.empty_absent_title') },
      new: { title: t('members.empty_new_title') },
      frozen: { title: t('members.empty_frozen_title') },
    };
    const cfg = emptyTitles[filter];

    return (
      <EmptyState
        icon={<Users className="w-6 h-6" />}
        title={cfg.title}
        description={cfg.desc}
        action={
          filter === 'all' && canManage ? (
            <Button variant="primary" size="lg" icon={<Plus className="w-4 h-4" />} onClick={onOpenAddModal}>
              {t('members.add_btn')}
            </Button>
          ) : filter !== 'all' ? (
            <Button variant="secondary" onClick={onClearFilters}>{t('members.clear_filters')}</Button>
          ) : undefined
        }
      />
    );
  }

  const columns: Column<MemberListItem>[] = [
    {
      key: 'member',
      header: t('members.col_member'),
      render: (m) => {
        const initials = getMemberInitials(m.first_name, m.last_name, m.name);
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-ak-sunken border border-ak-line flex items-center justify-center ak-tiny font-bold text-ak-ink overflow-hidden shrink-0">
              {m.photo_url ? (
                <img src={m.photo_url} alt="" loading="lazy" className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className={['ak-small font-semibold truncate', selectedMemberId === m.id ? 'text-ak-red' : 'text-ak-ink'].join(' ')}>
                {m.name}
              </div>
              <div className="ak-tiny text-ak-muted truncate">
                <span className="font-mono">{m.member_code}</span> · <span className="tabular-nums">{phoneDisplay(m.phone)}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'plan',
      header: t('members.col_plan'),
      render: (m) => (
        <div>
          <div className="ak-small font-medium text-ak-ink truncate">
            {m.plan_name || t('members.no_plan')}
          </div>
          <div className="ak-tiny text-ak-muted tabular-nums">
            {m.plan_end_date ? shortDate(m.plan_end_date, lang) : '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('members.col_status'),
      render: (m) => {
        const info = resolveMemberStatus(m);
        const label = info.daysLeft !== undefined ? t(info.labelKey, { count: info.daysLeft }) : t(info.labelKey);
        return <StatusPill status={info.kind} label={label} />;
      },
    },
    {
      key: 'due',
      header: t('members.col_balance'),
      align: 'right',
      render: (m) => {
        const due = Number(m.due ?? m.outstanding_balance ?? 0);
        return due > 0 ? (
          <StatusPill status="due" label={money(due, lang)} />
        ) : (
          <span className="ak-tiny text-ak-muted">—</span>
        );
      },
    },
    {
      key: 'actions',
      header: t('members.col_actions'),
      align: 'right',
      render: (m) => (
        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <a
            href={`tel:${m.phone}`}
            aria-label={t('members.call')}
            title={phoneDisplay(m.phone)}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-ak-ink-2 hover:bg-ak-sunken hover:text-ak-ink transition-colors"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
          </a>
          <IconButton
            label={t('members.whatsapp')}
            icon={<MessageCircle className="w-4 h-4" />}
            onClick={() => onSendWhatsApp(m)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <Card padding="none" className="lg:hidden divide-y divide-ak-line overflow-hidden">
        {members.map((m) => (
          <MemberRow
            key={m.id}
            member={m}
            selected={selectedMemberId === m.id}
            onSelect={onSelectMember}
            onSendWhatsApp={onSendWhatsApp}
          />
        ))}
      </Card>

      <div className="hidden lg:block">
        <DataTable
          columns={columns}
          data={members}
          keyExtractor={(m) => m.id}
          onRowClick={(m) => onSelectMember(m.id)}
          mobileLayout="scroll"
        />
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="pt-1">
          <Button variant="secondary" fullWidth loading={loadingMore} onClick={onLoadMore}>
            {t('members.load_more')}
          </Button>
        </div>
      )}
    </div>
  );
}
