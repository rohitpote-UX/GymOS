import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Info } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, ListRow, PageHeader, SkeletonCard, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { formatDate, money } from '../../lib/formatters';
import { openCheckout } from '../../lib/razorpay';

interface SaasPlan {
  id: number;
  name: string;
  code: string;
  price: number;
  interval: string;
  branch_limit: number;
  member_limit: number;
  features: string[];
}

interface BillingPayment {
  id: number;
  razorpay_payment_id: string;
  amount: number;
  created_at: string;
  period_end: string;
}

/** The gym's own subscription to this app: plan, renew online, past receipts. */
export default function BillingPage() {
  const { t } = useTranslation();
  const { user, refreshMe } = useAuth();
  const [plans, setPlans] = useState<SaasPlan[] | null>(null);
  const [payments, setPayments] = useState<BillingPayment[]>([]);
  const [interval, setInterval] = useState<'month' | 'year'>('month');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [online, setOnline] = useState(false);
  const [fake, setFake] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ plans: SaasPlan[]; recent_payments: BillingPayment[]; online_pay_available?: boolean; fake?: boolean }>(
        '/billing',
      );
      setPlans(res.data.plans);
      setPayments(res.data.recent_payments);
      setOnline(Boolean(res.data.online_pay_available));
      setFake(Boolean(res.data.fake));
    } catch (err) {
      toast.error(errorMessage(err));
      setPlans([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const checkout = async (plan: SaasPlan) => {
    setBusyId(plan.id);
    try {
      const order = (
        await api.post<{ razorpay_order_id: string; razorpay_key_id: string; amount_in_paise: number; fake?: boolean }>('/billing/order', {
          plan_id: plan.id,
          interval,
        })
      ).data;
      const paid = await openCheckout({
        key: order.razorpay_key_id,
        amount_paise: order.amount_in_paise,
        order_id: order.razorpay_order_id,
        name: user?.gym?.name || 'Gym Business OS',
        description: `${plan.name} (${interval})`,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        fake: Boolean(order.fake ?? fake),
        confirmText: t('billing.confirm_test_payment', 'Test payment: Confirm simulated subscription renewal?'),
      });
      if (!paid) return;
      const verify = await api.post<{ message: string }>('/billing/verify', {
        razorpay_order_id: paid.razorpay_order_id,
        razorpay_payment_id: paid.razorpay_payment_id,
        razorpay_signature: paid.razorpay_signature,
      });
      toast.success(verify.data.message);
      await refreshMe();
      await load();
    } catch (err: unknown) {
      const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
      if (code === 'online_pay_off') setOnline(false);
      toast.error(
        code === 'online_pay_off'
          ? t('billing.online_pay_unavailable', 'Online payment is not set up yet. Contact support to renew.')
          : errorMessage(err),
      );
    } finally {
      setBusyId(null);
    }
  };

  const planCode = user?.gym?.settings?.saas_plan_code as string | undefined;
  const isCurrent = (p: SaasPlan) => (planCode ? planCode === p.code : p.code === 'growth');
  const expires = user?.gym?.subscription_expires_at;

  return (
    <div className="w-full min-w-0 max-w-4xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('billing.title2', 'App subscription')}
        subtitle={
          expires
            ? t('billing.valid_until', 'Valid until {{date}}', { date: formatDate(expires) })
            : t('billing.trial', '14-day free trial')
        }
      />

      {plans !== null && !online && (
        <div className="rounded-2xl bg-ak-sunken p-3 flex items-start gap-2 ak-small text-ak-ink">
          <Info size={18} className="shrink-0 mt-0.5" />
          {t('billing.online_pay_unavailable', 'Online payment is not set up yet. Contact support to renew.')}
        </div>
      )}

      <ChoiceChips
        label={t('billing.pay_every', 'Pay every')}
        value={interval}
        onChange={setInterval}
        options={[
          { value: 'month', label: t('billing.monthly', 'Month') },
          { value: 'year', label: t('billing.yearly', 'Year (2 months free)') },
        ]}
      />

      {plans === null ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {plans.map((p) => {
            const current = isCurrent(p);
            return (
              <div key={p.id} className={`ak-card p-4 flex flex-col gap-3 ${current ? 'ring-2 ring-ak-ink' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="ak-title text-ak-ink">{p.name}</h3>
                  {current && <StatusPill status="active" label={t('billing.yours', 'Your plan')} />}
                </div>
                <p className="text-ak-ink">
                  <span className="tabular-nums text-3xl font-bold">{money(interval === 'year' ? p.price * 10 : p.price)}</span>
                  <span className="ak-small text-ak-muted">
                    {' '}
                    / {interval === 'year' ? t('billing.year', 'year') : t('billing.month', 'month')}
                  </span>
                </p>
                <p className="ak-small text-ak-muted">
                  {t('billing.limits', 'Up to {{b}} branches · {{m}} members', { b: p.branch_limit, m: p.member_limit })}
                </p>
                <ul className="space-y-1.5 flex-1">
                  {p.features?.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 ak-small text-ak-ink">
                      <Check size={16} className="shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                {online ? (
                  <Button variant={current ? 'primary' : 'secondary'} fullWidth loading={busyId === p.id} onClick={() => checkout(p)}>
                    {current ? t('billing.renew_current_plan', 'Renew Current Plan') : t('billing.switch', 'Switch to this plan')}
                  </Button>
                ) : (
                  <p className="ak-small text-ak-muted text-center">{t('billing.contact_support_renew', 'Contact support to renew')}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <section className="space-y-2">
        <h2 className="ak-small font-semibold text-ak-muted px-1">{t('billing.receipts', 'Past payments')}</h2>
        {payments.length === 0 ? (
          <p className="ak-card p-4 ak-small text-ak-muted">{t('billing.no_receipts', 'No payments yet')}</p>
        ) : (
          <div className="ak-card">
            {payments.map((p) => (
              <ListRow
                key={p.id}
                divided
                title={money(p.amount)}
                subtitle={`${formatDate(p.created_at)} · ${t('billing.extended_to', 'till {{date}}', { date: formatDate(p.period_end) })} · ${p.razorpay_payment_id}`}
                trailing={<StatusPill status="paid" label={t('billing.paid', 'Paid')} />}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
