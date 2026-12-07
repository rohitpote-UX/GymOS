import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, MoneyField, Sheet } from '../../components/ui';
import { READY_PLANS, type Plan } from './types';

/** Tick the plans you sell, fix the prices, add them all at once. */
export function ReadyPlans({
  open,
  existing,
  branchId,
  onClose,
  onAdded,
}: {
  open: boolean;
  existing: Plan[];
  branchId: number | null;
  onClose: () => void;
  onAdded: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [prices, setPrices] = useState<Record<string, number | ''>>({});
  const [busy, setBusy] = useState(false);

  const label = (key: string, fallback: string) => t(`plans.ready_${key}`, fallback);
  const taken = (key: string, fallback: string) =>
    existing.some((p) => p.name.trim().toLowerCase() === label(key, fallback).trim().toLowerCase());

  useEffect(() => {
    if (!open) return;
    const pick: Record<string, boolean> = {};
    const price: Record<string, number | ''> = {};
    READY_PLANS.forEach((p) => {
      pick[p.key] = !taken(p.key, p.name) && ['m1', 'm3', 'm6', 'm12'].includes(p.key);
      price[p.key] = p.price;
    });
    setPicked(pick);
    setPrices(price);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = READY_PLANS.filter((p) => picked[p.key] && !taken(p.key, p.name));

  const add = async () => {
    setBusy(true);
    let made = 0;
    try {
      for (const p of chosen) {
        await api.post('/membership-plans', {
          name: label(p.key, p.name),
          category: p.category,
          plan_type: p.plan_type,
          duration_days: p.duration_days,
          price: Number(prices[p.key]) || 0,
          pt_sessions_count: p.pt_sessions_count ?? 0,
          max_freeze_days: p.max_freeze_days,
          branch_id: branchId,
        });
        made += 1;
      }
      toast.success(t('plans.added_n', '{{count}} plans added', { count: made }));
      onAdded();
      onClose();
    } catch (err) {
      if (made) onAdded();
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('plans.ready_title', 'Ready-made plans')}
      subtitle={t('plans.ready_hint', 'Tick what you sell and set your price.')}
    >
      <div className="space-y-2">
        {READY_PLANS.map((p) => {
          const already = taken(p.key, p.name);
          return (
            <div key={p.key} className={`flex items-center gap-3 rounded-2xl border border-ak-line p-3 ${already ? 'opacity-55' : ''}`}>
              <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer min-h-11">
                <input
                  type="checkbox"
                  className="w-5 h-5 rounded shrink-0"
                  disabled={already}
                  checked={!!picked[p.key] && !already}
                  onChange={(e) => setPicked({ ...picked, [p.key]: e.target.checked })}
                />
                <span className="min-w-0">
                  <span className="block ak-body font-semibold text-ak-ink truncate">{label(p.key, p.name)}</span>
                  <span className="block ak-tiny text-ak-muted">
                    {already
                      ? t('plans.already_have', 'You already have this')
                      : t('plans.days_n', '{{count}} days', { count: p.duration_days })}
                  </span>
                </span>
              </label>
              {!already && (
                <MoneyField
                  label={t('plans.price', 'Price')}
                  value={prices[p.key] ?? ''}
                  onChange={(v) => setPrices({ ...prices, [p.key]: v })}
                  className="w-32 shrink-0"
                />
              )}
            </div>
          );
        })}
        <Button
          size="lg"
          fullWidth
          loading={busy}
          disabled={chosen.length === 0 || chosen.some((p) => !(Number(prices[p.key]) > 0))}
          onClick={add}
        >
          {t('plans.add_n', 'Add {{count}} plans', { count: chosen.length })}
        </Button>
      </div>
    </Sheet>
  );
}
