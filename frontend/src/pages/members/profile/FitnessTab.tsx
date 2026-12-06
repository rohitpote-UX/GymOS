import { useTranslation } from 'react-i18next';
import { Card, StatusPill } from '../../../components/ui';
import { formatDateTime, money, shortDate } from '../../../lib/formatters';
import type { MemberDetail } from '../types';

interface FitnessTabProps {
  member: MemberDetail;
}

export default function FitnessTab({ member }: FitnessTabProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const ptSessions = member.pt_sessions || [];
  const orders = member.pos_orders || [];

  if (ptSessions.length === 0 && orders.length === 0) {
    return (
      <Card padding="md">
        <p className="ak-small text-ak-muted">{t('members.no_fitness')}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {ptSessions.length > 0 && (
        <Card padding="md" className="space-y-2.5">
          <h3 className="ak-small font-semibold text-ak-muted">{t('members.pt_sessions')}</h3>
          <div className="divide-y divide-ak-line">
            {ptSessions.map((pt) => (
              <div key={pt.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="ak-small font-medium text-ak-ink tabular-nums">
                    {formatDateTime(pt.scheduled_at, lang)}
                  </div>
                  {pt.trainer?.name && <div className="ak-tiny text-ak-muted">{pt.trainer.name}</div>}
                </div>
                <StatusPill status={pt.status === 'completed' ? 'paid' : 'active'} label={pt.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {orders.length > 0 && (
        <Card padding="md" className="space-y-3">
          <h3 className="ak-small font-semibold text-ak-muted">{t('members.store_orders')}</h3>
          <div className="space-y-2.5">
            {orders.map((ord) => {
              const due = Number(ord.balance_due || 0);
              return (
                <div key={ord.id} className="p-3 rounded-xl bg-ak-sunken border border-ak-line space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono ak-tiny font-semibold text-ak-ink">{ord.order_number}</span>
                    <span className="ak-tiny text-ak-muted tabular-nums">{shortDate(ord.order_date, lang)}</span>
                  </div>
                  {ord.items?.map((item) => (
                    <div key={item.id} className="flex justify-between ak-tiny text-ak-ink-2">
                      <span>{item.quantity}× {item.product?.name}</span>
                      <span className="tabular-nums text-ak-ink">{money(item.total_amount, lang)}</span>
                    </div>
                  ))}
                  <div className="pt-1 border-t border-ak-line flex items-center justify-between ak-tiny">
                    <span className="tabular-nums text-ak-ink font-semibold">{money(ord.total_amount, lang)}</span>
                    <StatusPill
                      status={due > 0 ? 'due' : 'paid'}
                      label={due > 0 ? t('members.due_amount', { amount: money(due, lang) }) : t('status.paid')}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
