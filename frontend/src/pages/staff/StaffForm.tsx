import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Phone } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet } from '../../components/ui';
import { buildWaUrl, cleanPhone } from '../../lib/whatsapp';
import { ASSIGNABLE_ROLES, type AssignableRole, type BranchItem, type StaffUser } from './roles';
import { PhotoPicker, RolePicker, RoleTicks, useRoleText } from './RoleParts';

interface Props {
  open: boolean;
  person: StaffUser | null; // null = add new
  branches: BranchItem[];
  meId?: number;
  onClose: () => void;
  onSaved: () => void;
}

const isAssignable = (r: string): r is AssignableRole => (ASSIGNABLE_ROLES as readonly string[]).includes(r);

/** Add a staff member, or edit one: photo, job (with plain ticks), branch, stop/allow login. */
export function StaffForm({ open, person, branches, meId, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const { roleName } = useRoleText();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AssignableRole>('front_desk');
  const [branchId, setBranchId] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [askStop, setAskStop] = useState(false);

  const isNew = !person;
  const locked = !!person && (!isAssignable(person.role) || person.id === meId);

  useEffect(() => {
    if (!open) return;
    setName(person?.name ?? '');
    setPhone(person?.phone ?? '');
    setEmail(person?.email ?? '');
    setPassword('');
    setRole(person && isAssignable(person.role) ? person.role : 'front_desk');
    setBranchId(String(person?.primary_branch?.id ?? person?.primary_branch_id ?? branches[0]?.id ?? ''));
    setPhoto(person?.photo_data ?? null);
    setAskStop(false);
  }, [open, person, branches]);

  const phoneOk = cleanPhone(phone).length >= 10;
  const canSave = name.trim().length > 1 && phoneOk && !!branchId && (!isNew || (email.includes('@') && password.length >= 6));

  const save = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { name: name.trim(), phone, photo_data: photo, primary_branch_id: Number(branchId) };
      if (!locked) body.role = role;
      if (isNew) await api.post('/staff', { ...body, email: email.trim(), password, role });
      else await api.put(`/staff/${person.id}`, body);
      toast.success(isNew ? t('staffx.added', 'Staff added') : t('set.saved', 'Saved'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const setActive = async (active: boolean) => {
    if (!person) return;
    setBusy(true);
    try {
      await api.put(`/staff/${person.id}`, { is_active: active });
      toast.success(active ? t('staffx.allowed', 'Can log in again') : t('staffx.stopped', 'Login stopped. Their history stays.'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? t('staffx.add', 'Add staff') : person.name}
      subtitle={isNew ? t('staffx.add_hint', 'They log in with their phone or email and the password you set.') : roleName(person.role)}
    >
      <div className="space-y-4">
        <PhotoPicker name={name} photo={photo} onChange={setPhoto} />

        {person?.phone && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => (window.location.href = `tel:${cleanPhone(person.phone ?? '')}`)}>
              <Phone size={16} /> {t('enq.call', 'Call')}
            </Button>
            <Button variant="secondary" onClick={() => window.open(buildWaUrl(person.phone ?? '', ''), '_blank')}>
              <MessageCircle size={16} /> WhatsApp
            </Button>
          </div>
        )}

        <Field label={t('staffx.name', 'Name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        <Field
          label={t('staffx.phone', 'Mobile number')}
          inputMode="numeric"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={phone && !phoneOk ? t('staffx.phone_bad', 'Enter a 10-digit mobile number') : undefined}
        />
        {isNew && (
          <>
            <Field
              label={t('staffx.email', 'Email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
            />
            <Field
              label={t('staffx.password', 'Starting password')}
              hint={t('staffx.password_hint', 'At least 6 letters. Tell them yourself; they can change it later.')}
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </>
        )}

        {locked ? <RoleTicks role={person.role} /> : <RolePicker value={role} onChange={setRole} />}

        {branches.length > 1 && (
          <div className="space-y-2">
            <p className="ak-small font-semibold text-ak-ink">{t('staffx.branch', 'Works at')}</p>
            <ChoiceChips
              label={t('staffx.branch', 'Works at')}
              value={branchId}
              onChange={setBranchId}
              options={branches.map((b) => ({ value: String(b.id), label: b.name }))}
            />
          </div>
        )}

        <Button size="lg" fullWidth loading={busy} disabled={!canSave} onClick={save}>
          {isNew ? t('staffx.add', 'Add staff') : t('stock.save', 'Save')}
        </Button>

        {!isNew && !locked && (
          <div className="border-t border-ak-line pt-4">
            {!person.is_active ? (
              <Button variant="secondary" fullWidth loading={busy} onClick={() => setActive(true)}>
                {t('staffx.allow', 'Allow login again')}
              </Button>
            ) : askStop ? (
              <div className="rounded-2xl bg-ak-sunken p-3 space-y-2">
                <p className="ak-small text-ak-ink">
                  {t('staffx.stop_q', 'Stop {{name}} from logging in? Their payments and history stay.', { name: person.name })}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => setAskStop(false)}>
                    {t('staffx.keep', 'Keep')}
                  </Button>
                  <Button variant="danger" loading={busy} onClick={() => setActive(false)}>
                    {t('staffx.stop', 'Stop login')}
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" fullWidth onClick={() => setAskStop(true)}>
                {t('staffx.stop_btn', 'Stop login (left the job)')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
