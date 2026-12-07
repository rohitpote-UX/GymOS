import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Users } from 'lucide-react';
import api from '../../api/client';
import { Button, EmptyState, ListRow, PageHeader, SearchBox, SkeletonRow, StatusPill, Tabs } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import type { BranchItem, StaffUser } from './roles';
import { StaffAvatar, useRoleText } from './RoleParts';
import { StaffForm } from './StaffForm';

/** Everyone who works at the gym, with a photo and their job in plain words. */
export default function StaffPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { roleName } = useRoleText();
  const [staff, setStaff] = useState<StaffUser[] | null>(null);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [tab, setTab] = useState<'active' | 'off'>('active');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<StaffUser | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, b] = await Promise.all([api.get<StaffUser[]>('/staff'), api.get<BranchItem[]>('/branches')]);
      setStaff(s.data);
      setBranches(b.data);
    } catch {
      setStaff([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const offCount = staff?.filter((s) => !s.is_active).length ?? 0;
  const view = offCount > 0 ? tab : 'active';
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (staff ?? [])
      .filter((s) => (view === 'active' ? s.is_active : !s.is_active))
      .filter((s) => !needle || s.name.toLowerCase().includes(needle) || (s.phone ?? '').includes(needle));
  }, [staff, view, q]);

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('staffx.title', 'Staff')}
        subtitle={t('staffx.subtitle', 'Who works here and what they can do')}
        action={
          <Button onClick={() => setOpen('new')}>
            <Plus size={18} /> {t('staffx.add', 'Add staff')}
          </Button>
        }
      />

      {offCount > 0 && (
        <Tabs
          ariaLabel={t('staffx.title', 'Staff')}
          value={view}
          onChange={setTab}
          items={[
            { value: 'active', label: t('staffx.working', 'Working') },
            { value: 'off', label: t('staffx.left', 'Login stopped'), count: offCount },
          ]}
        />
      )}

      {(staff?.length ?? 0) > 6 && <SearchBox value={q} onChange={setQ} placeholder={t('staffx.search', 'Search by name or phone')} />}

      {staff === null ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title={q ? t('staffx.none_found', 'No one with that name') : t('staffx.empty', 'No staff added yet')}
          description={q ? undefined : t('staffx.empty_hint', 'Add your front desk, trainers and manager so each has their own login.')}
          actionLabel={q ? undefined : t('staffx.add', 'Add staff')}
          onAction={q ? undefined : () => setOpen('new')}
        />
      ) : (
        <div className="ak-card">
          {shown.map((s) => (
            <ListRow
              key={s.id}
              divided
              chevron
              leading={<StaffAvatar name={s.name} photo={s.photo_data} />}
              title={s.name}
              subtitle={[roleName(s.role), branches.length > 1 ? s.primary_branch?.name : null].filter(Boolean).join(' · ')}
              trailing={!s.is_active ? <StatusPill status="frozen" label={t('staffx.off', 'Stopped')} /> : undefined}
              onClick={() => setOpen(s)}
            />
          ))}
        </div>
      )}

      <StaffForm
        open={open !== null}
        person={open && open !== 'new' ? open : null}
        branches={branches}
        meId={user?.id}
        onClose={() => setOpen(null)}
        onSaved={load}
      />
    </div>
  );
}
