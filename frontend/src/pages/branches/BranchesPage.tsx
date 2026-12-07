import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Plus } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, EmptyState, Field, ListRow, PageHeader, Sheet, SkeletonRow, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface BranchItem {
  id: number;
  name: string;
  code?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  capacity?: number | null;
  is_active: boolean;
  is_primary: boolean;
  members_count?: number;
  staff_count?: number;
}

/** Each place the gym runs from. Edit name, address and phone; the short code stays fixed (it is in QR links). */
export default function BranchesPage() {
  const { t } = useTranslation();
  const { refreshMe } = useAuth();
  const [list, setList] = useState<BranchItem[] | null>(null);
  const [open, setOpen] = useState<BranchItem | 'new' | null>(null);
  const [f, setF] = useState({ name: '', code: '', city: '', address: '', phone: '', capacity: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await api.get<BranchItem[]>('/branches')).data);
    } catch {
      setList([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const edit = (b: BranchItem | 'new') => {
    const x = b === 'new' ? null : b;
    setF({
      name: x?.name ?? '',
      code: x?.code ?? '',
      city: x?.city ?? '',
      address: x?.address ?? '',
      phone: x?.phone ?? '',
      capacity: x?.capacity ? String(x.capacity) : '',
    });
    setOpen(b);
  };

  const save = async () => {
    const body = {
      name: f.name.trim(),
      city: f.city.trim() || null,
      address: f.address.trim() || null,
      phone: f.phone.trim() || null,
      capacity: f.capacity ? Number(f.capacity) : null,
    };
    setBusy(true);
    try {
      if (open === 'new') await api.post('/branches', { ...body, code: f.code.trim() || null });
      else if (open) await api.put(`/branches/${open.id}`, body);
      toast.success(t('set.saved', 'Saved'));
      setOpen(null);
      load();
      refreshMe();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const isNew = open === 'new';

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('set.branches', 'Branches')}
        subtitle={t('br.subtitle', 'Each place your gym runs from')}
        action={
          <Button onClick={() => edit('new')}>
            <Plus size={18} /> {t('br.add', 'Add branch')}
          </Button>
        }
      />

      {list === null ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Building2 size={28} />}
          title={t('br.empty', 'No branches yet')}
          actionLabel={t('br.add', 'Add branch')}
          onAction={() => edit('new')}
        />
      ) : (
        <div className="ak-card">
          {list.map((b) => (
            <ListRow
              key={b.id}
              divided
              chevron
              leading={
                <span className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-ink-2 flex items-center justify-center">
                  <Building2 size={20} />
                </span>
              }
              title={b.name}
              subtitle={[b.city, t('br.counts', '{{m}} members · {{s}} staff', { m: b.members_count ?? 0, s: b.staff_count ?? 0 })]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                b.is_primary ? (
                  <StatusPill status="active" label={t('br.main', 'Main')} />
                ) : !b.is_active ? (
                  <StatusPill status="frozen" label={t('br.closed', 'Closed')} />
                ) : undefined
              }
              onClick={() => edit(b)}
            />
          ))}
        </div>
      )}

      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={isNew ? t('br.add', 'Add branch') : f.name}
        subtitle={
          !isNew && f.code ? t('br.code_fixed', 'Branch code {{code}} (used in QR links, cannot change)', { code: f.code }) : undefined
        }
      >
        <div className="space-y-3">
          <Field label={t('br.name', 'Branch name')} value={f.name} onChange={set('name')} placeholder={t('br.name_eg', 'e.g. Kothrud')} />
          {isNew && (
            <Field label={t('br.code', 'Short code (optional)')} value={f.code} onChange={set('code')} maxLength={30} placeholder="KOTH" />
          )}
          <Field label={t('br.city', 'City')} value={f.city} onChange={set('city')} />
          <Field label={t('br.address', 'Address')} value={f.address} onChange={set('address')} />
          <Field label={t('br.phone', 'Branch phone')} inputMode="tel" value={f.phone} onChange={set('phone')} />
          <Field
            label={t('br.capacity', 'How many people fit at once (optional)')}
            inputMode="numeric"
            value={f.capacity}
            onChange={(e) => setF({ ...f, capacity: e.target.value.replace(/\D/g, '') })}
          />
          <Button size="lg" fullWidth loading={busy} disabled={f.name.trim().length < 2} onClick={save}>
            {t('stock.save', 'Save')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
