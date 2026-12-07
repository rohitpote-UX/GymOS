import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Sparkles } from 'lucide-react';
import api from '../../api/client';
import { Button, EmptyState, PageHeader, SkeletonCard } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/formatters';
import { PlanForm } from './PlanForm';
import { ReadyPlans } from './ReadyPlans';
import type { Plan } from './types';

/** Plans as price cards. New gyms start from a ready-made set. */
export default function PlansPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { activeBranchId } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Plan | null | 'new'>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<Plan[]>('/membership-plans', { params: { branch_id: activeBranchId } });
      setPlans(Array.isArray(res.data) ? res.data : []);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  const sorted = [...plans].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.duration_days - b.duration_days);

  return (
    <div className="w-full min-w-0 max-w-4xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('plans.title', 'Plans')}
        action={
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus size={18} aria-hidden="true" /> {t('plans.new_short', 'Plan')}
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={28} />}
          title={t('plans.empty', 'No plans yet')}
          description={t('plans.empty_hint', 'Start with ready-made plans and change the prices.')}
          actionLabel={t('plans.use_ready', 'Use ready-made plans')}
          onAction={() => setReady(true)}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {sorted.map((p) => {
              const months = Math.round(p.duration_days / 30);
              const perMonth = months > 1 ? Number(p.price) / months : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEditing(p)}
                  className={`ak-card p-4 text-left space-y-1 cursor-pointer hover:bg-ak-sunken transition-colors ${p.is_active ? '' : 'opacity-55'}`}
                >
                  <p className="ak-small font-semibold text-ak-ink-2 line-clamp-2">{p.name}</p>
                  <p className="text-2xl font-bold text-ak-ink">{money(p.price, lang)}</p>
                  <p className="ak-tiny text-ak-muted">
                    {t('plans.days_n', '{{count}} days', { count: p.duration_days })}
                    {perMonth > 0 && ` · ${t('plans.per_month', '{{amount}}/month', { amount: money(Math.round(perMonth), lang) })}`}
                  </p>
                  {(p.pt_sessions_count ?? 0) > 0 && (
                    <p className="ak-tiny text-ak-ink-2">
                      {t('plans.sessions_n', '{{count}} PT sessions', { count: p.pt_sessions_count ?? 0 })}
                    </p>
                  )}
                  {Number(p.admission_fee) > 0 && (
                    <p className="ak-tiny text-ak-ink-2">
                      {t('plans.plus_joining', '+ {{amount}} joining fee', { amount: money(p.admission_fee, lang) })}
                    </p>
                  )}
                  {!p.is_active && <p className="ak-tiny font-semibold text-ak-muted">{t('stock.hidden', 'Hidden')}</p>}
                </button>
              );
            })}
          </div>
          <Button variant="ghost" fullWidth onClick={() => setReady(true)}>
            <Sparkles size={16} aria-hidden="true" /> {t('plans.use_ready', 'Use ready-made plans')}
          </Button>
        </>
      )}

      <PlanForm
        open={editing !== null}
        plan={editing === 'new' ? null : editing}
        branchId={activeBranchId}
        onClose={() => setEditing(null)}
        onSaved={load}
      />
      <ReadyPlans open={ready} existing={plans} branchId={activeBranchId} onClose={() => setReady(false)} onAdded={load} />
    </div>
  );
}
