import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { money, formatDate } from '../../lib/formatters';
import { openWhatsApp, WhatsAppTemplates } from '../../lib/whatsapp';
import {
  Button,
  Card,
  EmptyState,
  ListRow,
  SearchBox,
  SkeletonRow,
  StatusPill,
} from '../../components/ui';
import type { MoneyEntry } from './useMoneyToday';

interface PaymentItem {
  id: number;
  receipt_number: string;
  type: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  created_at?: string;
  collected_by_user_id?: number | null;
  member: {
    id: number;
    member_code: string;
    first_name: string;
    last_name?: string;
    phone: string;
  };
  membership?: {
    id: number;
    plan?: { name: string };
  };
}

interface Props {
  branchId?: number | null;
  onSelectEntry: (entry: MoneyEntry) => void;
}

export const PaymentsList: React.FC<Props> = ({ branchId, onSelectEntry }) => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get<{ payments: { data: PaymentItem[] } }>('/payments', {
        params: { ...(branchId ? { branch_id: branchId } : {}), ...(search ? { search } : {}) },
      });
      setPayments(res.data.payments?.data || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [branchId, search]);

  useEffect(() => {
    load();
  }, [load]);

  const sendReceipt = (p: PaymentItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = WhatsAppTemplates.paymentReceipt({
      gymName: user?.gym?.name || 'Our Gym',
      memberName: `${p.member?.first_name || ''} ${p.member?.last_name || ''}`.trim() || 'Member',
      receiptNumber: p.receipt_number,
      amount: p.amount,
      paymentMethod: p.payment_method,
      planName: p.membership?.plan?.name || 'Gym Subscription',
    });
    openWhatsApp(p.member?.phone || '', text);
  };

  return (
    <div className="space-y-3">
      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder={t('common.search', 'Search receipts or members')}
      />

      {loading ? (
        <Card variant="surface" padding="none" className="divide-y divide-ak-line">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </Card>
      ) : payments.length === 0 ? (
        <EmptyState
          title={t('money.all_payments', 'All payments')}
          description={t('money.nothing_today', 'No payments found')}
        />
      ) : (
        <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
          {payments.map((p) => {
            const isRefund = p.type === 'refund';
            const canVoid =
              Number(p.collected_by_user_id) === Number(user?.id) &&
              Boolean(p.created_at) &&
              Date.now() - new Date(p.created_at!).getTime() <= 10 * 60 * 1000;

            return (
              <ListRow
                key={p.id}
                onClick={() =>
                  onSelectEntry({
                    id: `${p.type}-${p.id}`,
                    kind: isRefund ? 'refund' : 'payment',
                    record_id: p.id,
                    title: `${p.member?.first_name || ''} ${p.member?.last_name || ''}`.trim() || 'Member',
                    subtitle: p.membership?.plan?.name || p.receipt_number,
                    method: p.payment_method,
                    amount: Number(p.amount),
                    is_minus: isRefund,
                    time: p.created_at || p.payment_date,
                    can_void: canVoid,
                    member_id: p.member?.id,
                    receipt_number: p.receipt_number,
                  })
                }
                chevron
                title={`${p.member?.first_name || ''} ${p.member?.last_name || ''}`.trim() || 'Member'}
                subtitle={`${p.receipt_number} · ${formatDate(p.payment_date, i18n.language)} · ${p.payment_method.toUpperCase()}`}
                trailing={
                  <div className="flex items-center gap-2">
                    {!isRefund && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<MessageCircle className="w-4 h-4" />}
                        onClick={(e) => sendReceipt(p, e)}
                        aria-label={t('ui.whatsapp_receipt', 'WhatsApp receipt')}
                      />
                    )}
                    <div className="text-right">
                      <div
                        className={`ak-body font-semibold tabular-nums ${
                          isRefund ? 'text-ak-ink-2' : 'text-ak-green'
                        }`}
                      >
                        {isRefund
                          ? `-${money(p.amount, i18n.language)}`
                          : `+${money(p.amount, i18n.language)}`}
                      </div>
                      <StatusPill status={isRefund ? 'frozen' : 'paid'} label={isRefund ? 'Refund' : 'Paid'} />
                    </div>
                  </div>
                }
              />
            );
          })}
        </Card>
      )}
    </div>
  );
};

export default PaymentsList;
