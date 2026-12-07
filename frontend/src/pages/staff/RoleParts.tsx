import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Check, X } from 'lucide-react';
import { toast } from '../../components/feedback/feedbackStore';
import { ChoiceChips } from '../../components/ui';
import { fileToSmallDataUrl } from '../../lib/imageData';
import { ABILITIES, ASSIGNABLE_ROLES, canDo, initials, type AssignableRole } from './roles';

export function useRoleText() {
  const { t } = useTranslation();
  const roleName = (r: string) =>
    ({
      gym_owner: t('staffx.r_owner', 'Owner'),
      branch_manager: t('staffx.r_manager', 'Manager'),
      front_desk: t('staffx.r_desk', 'Front desk'),
      receptionist: t('staffx.r_desk', 'Front desk'),
      trainer: t('staffx.r_trainer', 'Trainer'),
      accountant: t('staffx.r_accounts', 'Accounts'),
      inventory_manager: t('staffx.r_stock', 'Stock keeper'),
    })[r] ?? r;
  const ability = {
    money: t('staffx.a_money', 'Can take money'),
    refund: t('staffx.a_refund', 'Can give refunds'),
    members: t('staffx.a_members', 'Can add and edit members'),
    enquiries: t('staffx.a_enquiries', 'Can handle enquiries'),
    shop: t('staffx.a_shop', 'Can sell in the shop'),
    stock: t('staffx.a_stock', 'Can change stock'),
    workouts: t('staffx.a_workouts', 'Can make workout & diet plans'),
    reports: t('staffx.a_reports', 'Can see money reports'),
    staff: t('staffx.a_staff', 'Can add staff & change settings'),
  };
  return { roleName, ability };
}

/** What a role can do, as yes/no ticks — no permission codes. */
export function RoleTicks({ role }: { role: string }) {
  const { t } = useTranslation();
  const { ability } = useRoleText();
  return (
    <ul className="rounded-2xl bg-ak-sunken p-3 grid gap-1.5">
      {ABILITIES.map((a) => {
        const yes = canDo(role, a);
        return (
          <li key={a} className={`flex items-center gap-2 ak-small ${yes ? 'text-ak-ink' : 'text-ak-muted'}`}>
            {yes ? <Check size={16} className="text-ak-ink shrink-0" aria-hidden /> : <X size={16} className="shrink-0" aria-hidden />}
            <span className="flex-1">{ability[a]}</span>
            <span className="font-semibold">{yes ? t('set.yes', 'Yes') : t('set.no', 'No')}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function RolePicker({ value, onChange }: { value: AssignableRole; onChange: (r: AssignableRole) => void }) {
  const { t } = useTranslation();
  const { roleName } = useRoleText();
  return (
    <div className="space-y-2">
      <p className="ak-small font-semibold text-ak-ink">{t('staffx.role', 'Job')}</p>
      <ChoiceChips
        label={t('staffx.role', 'Job')}
        value={value}
        onChange={onChange}
        options={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: roleName(r) }))}
      />
      <RoleTicks role={value} />
    </div>
  );
}

export function StaffAvatar({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  return photo ? (
    <img src={photo} alt="" className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span
      className="rounded-full bg-ak-sunken text-ak-ink-2 font-semibold flex items-center justify-center shrink-0 ak-small"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials(name) || '?'}
    </span>
  );
}

/** Tap the face to add or change the photo. */
export function PhotoPicker({ name, photo, onChange }: { name: string; photo: string | null; onChange: (p: string | null) => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      onChange(await fileToSmallDataUrl(file, 256));
    } catch {
      toast.error(t('staffx.photo_bad', 'Could not read this photo'));
    }
  };
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        className="relative cursor-pointer rounded-full"
        onClick={() => input.current?.click()}
        aria-label={t('staffx.photo', 'Photo')}
      >
        <StaffAvatar name={name} photo={photo} size={64} />
        <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-ak-surface border border-ak-line flex items-center justify-center text-ak-ink-2">
          <Camera size={14} />
        </span>
      </button>
      <div className="ak-small">
        <button type="button" className="font-semibold text-ak-ink underline cursor-pointer min-h-9" onClick={() => input.current?.click()}>
          {photo ? t('staffx.photo_change', 'Change photo') : t('staffx.photo_add', 'Add photo')}
        </button>
        {photo && (
          <button type="button" className="block text-ak-muted underline cursor-pointer min-h-9" onClick={() => onChange(null)}>
            {t('staffx.photo_remove', 'Remove photo')}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
