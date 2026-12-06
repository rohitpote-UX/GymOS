import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, PlusCircle, Receipt, RotateCcw, Wallet } from 'lucide-react';
import { Card, ListRow } from '../../components/ui';
import { money, shortDate } from '../../lib/formatters';
import type { CounterMemberDetail, CounterPlan, CounterQueryMode, CounterSelection } from './types';

interface StepWhatProps {
  member: CounterMemberDetail;
  plans: CounterPlan[];
  queryMode: CounterQueryMode;
  onSelect: (selection: CounterSelection) => void;
}

export default function StepWhat({ member, plans, queryMode, onSelect }: StepWhatProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [pickingPlan, setPickingPlan] = useState(queryMode === 'new');

  const fullName = `${member.first_name} ${member.last_name || ''}`.trim();
  const openInvoices = (member.invoices || [])
    .filter((inv) => Number(inv.balance_due) > 0.005)
    .sort((a, b) => a.id - b.id);

  const totalDue = Number(member.due_breakdown?.total ?? member.outstanding_balance ?? 0);
  const currentMembership = member.current_membership || member.active_membership;
  const currentPlan = currentMembership?.plan || null;

  const expectedRenewTill = (() => {
    if (!currentPlan) return null;
    const baseStr = currentMembership?.end_date;
    const base = baseStr ? new Date(`${baseStr.slice(0, 10)}T12:00:00`) : new Date();
    const start = isNaN(base.getTime()) || base.getTime() < Date.now() ? new Date() : base;
    const end = new Date(start);
    end.setDate(end.getDate() + (currentPlan.duration_days || 30));
    return end.toISOString().slice(0, 10);
  })();

  if (pickingPlan) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="ak-small font-semibold text-ak-muted">{t('counter.choose_plan')}</div>
          <button
            type="button"
            onClick={() => setPickingPlan(false)}
            className="ak-small font-semibold text-ak-red cursor-pointer min-h-[44px] px-2"
          >
            {t('common.back')}
          </button>
        </div>

        {plans.map((p) => (
          <ListRow
            key={p.id}
            onClick={() =>
              onSelect({
                kind: 'new',
                planId: p.id,
                planName: p.name,
                totalAmount: Number(p.price),
                label: p.name,
              })
            }
            title={p.name}
            subtitle={t('counter.days_short', { days: p.duration_days })}
            trailing={
              <div className="flex items-center gap-2">
                <span className="ak-title font-bold text-ak-ink tabular-nums">
                  {money(p.price, lang)}
                </span>
                <ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />
              </div>
            }
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Card variant="sunken" padding="sm" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="ak-body font-bold text-ak-ink truncate">{fullName}</div>
          <div className="ak-tiny text-ak-muted font-mono">{member.member_code}</div>
        </div>
        {totalDue > 0 && (
          <span className="ak-small font-bold text-[var(--ak-amber-pill-ink)] bg-ak-amber-tint px-3 py-1 rounded-full tabular-nums shrink-0">
            {money(totalDue, lang)}
          </span>
        )}
      </Card>

      <div className="space-y-2.5">
        {openInvoices.map((inv) => {
          const bal = Number(inv.balance_due);
          return (
            <ListRow
              key={inv.id}
              onClick={() =>
                onSelect({
                  kind: 'due',
                  invoiceId: inv.id,
                  invoiceNumber: inv.invoice_number,
                  planName: inv.membership?.plan?.name,
                  totalAmount: bal,
                  label: t('counter.clear_due', { amount: money(bal, lang) }),
                })
              }
              leading={
                <div className="w-10 h-10 rounded-xl bg-ak-amber-tint text-[var(--ak-amber-pill-ink)] flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" aria-hidden="true" />
                </div>
              }
              title={
                <span className="tabular-nums">
                  {t('counter.clear_due', { amount: money(bal, lang) })}
                </span>
              }
              subtitle={
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="font-mono">{inv.invoice_number}</span>
                  {inv.due_date && (
                    <>
                      <span>·</span>
                      <span>{t('counter.due_till', { date: shortDate(inv.due_date, lang) })}</span>
                    </>
                  )}
                </span>
              }
              trailing={<ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />}
            />
          );
        })}

        {currentPlan && (
          <ListRow
            onClick={() =>
              onSelect({
                kind: 'renew',
                planId: currentPlan.id,
                planName: currentPlan.name,
                totalAmount: Number(currentPlan.price),
                label: t('counter.renew_plan', { plan: currentPlan.name }),
              })
            }
            leading={
              <div className="w-10 h-10 rounded-xl bg-ak-red-tint text-[var(--ak-red-pill-ink)] flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
              </div>
            }
            title={
              <span className="tabular-nums">
                {t('counter.renew_plan', { plan: currentPlan.name })} · {money(currentPlan.price, lang)}
              </span>
            }
            subtitle={
              expectedRenewTill
                ? <span className="tabular-nums">{t('counter.till_date', { date: shortDate(expectedRenewTill, lang) })}</span>
                : undefined
            }
            trailing={<ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />}
          />
        )}

        <ListRow
          onClick={() => setPickingPlan(true)}
          leading={
            <div className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-ink flex items-center justify-center shrink-0">
              <PlusCircle className="w-5 h-5" aria-hidden="true" />
            </div>
          }
          title={t('counter.new_plan')}
          subtitle={t('counter.new_plan_sub')}
          trailing={<ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />}
        />

        {(totalDue > 0 || openInvoices.length > 0) && (
          <ListRow
            onClick={() =>
              onSelect({
                kind: 'other',
                totalAmount: totalDue,
                label: t('counter.other_amount'),
              })
            }
            leading={
              <div className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-muted flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
            }
            title={t('counter.other_amount')}
            subtitle={t('counter.other_amount_sub')}
            trailing={<ChevronRight className="w-4 h-4 text-ak-muted" aria-hidden="true" />}
          />
        )}
      </div>
    </div>
  );
}
