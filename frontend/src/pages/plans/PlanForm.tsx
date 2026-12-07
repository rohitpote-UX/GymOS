import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../components/ui';
import { DAY_CHOICES, type Plan } from './types';

const CATEGORY_FOR_DAYS: Record<number, string> = { 30: 'monthly', 90: 'quarterly', 180: 'half_yearly', 365: 'annual' };

/** Add or edit one plan: name, price, days. PT sessions and freeze are optional. */
export function PlanForm({
  open,
  plan,
  branchId,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan | null;
  branchId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [days, setDays] = useState<number>(30);
  const [customDays, setCustomDays] = useState('');
  const [admission, setAdmission] = useState<number | ''>(0);
  const [isPt, setIsPt] = useState(false);
  const [sessions, setSessions] = useState('12');
  const [freeze, setFreeze] = useState('0');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(plan?.name ?? '');
    setPrice(plan ? Number(plan.price) : '');
    const d = plan?.duration_days ?? 30;
    const preset = (DAY_CHOICES as readonly number[]).includes(d);
    setDays(preset ? d : 0);
    setCustomDays(preset ? '' : String(d));
    setAdmission(plan ? Number(plan.admission_fee) || 0 : 0);
    setIsPt(plan?.plan_type === 'pt');
    setSessions(String(plan?.pt_sessions_count || 12));
    setFreeze(String(plan?.max_freeze_days ?? 0));
    setConfirmDelete(false);
  }, [open, plan]);

  const realDays = days || parseInt(customDays, 10) || 0;

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const body = {
      name: name.trim(),
      price: Number(price) || 0,
      duration_days: realDays,
      admission_fee: Number(admission) || 0,
      plan_type: isPt ? 'pt' : 'regular',
      category: isPt ? 'pt_package' : (CATEGORY_FOR_DAYS[realDays] ?? 'custom'),
      pt_sessions_count: isPt ? parseInt(sessions, 10) || 0 : 0,
      max_freeze_days: parseInt(freeze, 10) || 0,
    };
    return run(
      () => (plan ? api.put(`/membership-plans/${plan.id}`, body) : api.post('/membership-plans', { ...body, branch_id: branchId })),
      t('plans.saved', 'Plan saved'),
    );
  };

  const inUse = (plan?.member_memberships_count ?? 0) > 0;

  return (
    <Sheet open={open} onClose={onClose} title={plan ? t('plans.edit', 'Edit plan') : t('plans.new', 'New plan')}>
      <div className="space-y-3">
        <Field
          label={t('plans.name', 'Plan name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('plans.name_eg', 'e.g. 3 months')}
        />
        <MoneyField label={t('plans.price', 'Price')} value={price} onChange={setPrice} />
        <div className="space-y-1.5">
          <p className="ak-small font-semibold text-ak-ink-2">{t('plans.how_long', 'How long')}</p>
          <ChoiceChips
            label={t('plans.how_long', 'How long')}
            value={days}
            onChange={setDays}
            options={[
              ...DAY_CHOICES.map((d) => ({ value: d as number, label: t(`plans.len_${d}`) })),
              { value: 0, label: t('plans.len_other', 'Other') },
            ]}
          />
          {days === 0 && (
            <Field
              label={t('plans.days', 'Days')}
              inputMode="numeric"
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value.replace(/\D/g, '').slice(0, 4))}
            />
          )}
        </div>

        <details className="rounded-2xl border border-ak-line px-3 py-2">
          <summary className="ak-small font-semibold text-ak-ink-2 cursor-pointer min-h-9 flex items-center">
            {t('stock.more_details', 'More details')}
          </summary>
          <div className="space-y-3 pt-2">
            <MoneyField label={t('plans.admission', 'Joining fee (one time)')} value={admission} onChange={setAdmission} />
            <label className="flex items-center gap-2 min-h-11 ak-small text-ak-ink-2 cursor-pointer">
              <input type="checkbox" checked={isPt} onChange={(e) => setIsPt(e.target.checked)} className="w-5 h-5 rounded" />
              <span>{t('plans.is_pt', 'Personal training plan')}</span>
            </label>
            {isPt && (
              <Field
                label={t('plans.sessions', 'PT sessions')}
                inputMode="numeric"
                value={sessions}
                onChange={(e) => setSessions(e.target.value.replace(/\D/g, '').slice(0, 3))}
              />
            )}
            <Field
              label={t('plans.freeze', 'Freeze allowed (days)')}
              inputMode="numeric"
              value={freeze}
              onChange={(e) => setFreeze(e.target.value.replace(/\D/g, '').slice(0, 3))}
            />
          </div>
        </details>

        <Button
          size="lg"
          fullWidth
          loading={busy}
          disabled={!name.trim() || !(Number(price) >= 0) || price === '' || realDays < 1}
          onClick={save}
        >
          {t('stock.save', 'Save')}
        </Button>

        {plan && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="ghost"
              onClick={() =>
                run(
                  () => api.put(`/membership-plans/${plan.id}`, { is_active: !plan.is_active }),
                  plan.is_active ? t('plans.stopped', 'Plan hidden') : t('plans.restarted', 'Plan back on sale'),
                )
              }
            >
              {plan.is_active ? t('stock.stop_selling', 'Stop selling') : t('stock.sell_again', 'Sell again')}
            </Button>
            {!inUse &&
              (confirmDelete ? (
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={() => run(() => api.delete(`/membership-plans/${plan.id}`), t('plans.deleted', 'Plan deleted'))}
                >
                  {t('plans.delete_sure', 'Yes, delete')}
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
                  {t('plans.delete', 'Delete')}
                </Button>
              ))}
          </div>
        )}
        {plan && inUse && (
          <p className="ak-tiny text-ak-muted">
            {t('plans.in_use', '{{count}} members used this plan, so it can only be hidden.', {
              count: plan.member_memberships_count ?? 0,
            })}
          </p>
        )}
      </div>
    </Sheet>
  );
}
