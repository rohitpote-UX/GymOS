import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import api from '../api/client';
import { Button, Card, EmptyState, SkeletonCard, StatusPill } from '../components/ui';
import { formatReceiptMode } from '../features/counter/receiptText';
import { money, shortDate } from '../lib/formatters';

interface PublicReceiptPayload {
  gym: {
    name?: string | null;
    phone?: string | null;
    logo_url?: string | null;
  };
  receipt_number: string;
  date?: string | null;
  amount: number;
  payment_method: string;
  status: string;
  voided?: boolean;
  member: {
    first_name?: string | null;
    code?: string | null;
  };
  plan?: {
    name: string;
    valid_till?: string | null;
  } | null;
  remaining_due: number;
  footer?: string | null;
  language?: 'en' | 'hi' | 'mr';
  gst?: {
    gstin?: string | null;
    sac_code?: string | null;
    taxable_amount: number;
    tax_rate: number;
    cgst: number;
    sgst: number;
    tax_amount: number;
  };
}

export default function ReceiptPublic() {
  const { payment } = useParams<{ payment: string }>();
  const location = useLocation();
  const { t, i18n } = useTranslation();

  const [data, setData] = useState<PublicReceiptPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadReceipt() {
      if (!payment) {
        setError(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const res = await api.get<PublicReceiptPayload>(`/receipts/${payment}${location.search}`);
        if (!cancelled) setData(res.data);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadReceipt();
    return () => { cancelled = true; };
  }, [payment, location.search]);

  const lang = data?.language || i18n.language;

  return (
    <div className="min-h-screen bg-ak-chalk text-ak-ink px-4 py-6 sm:py-10">
      <style>{`
        @media print {
          body { background: #fff !important; color: #000 !important; }
          .ak-public-no-print { display: none !important; }
          .ak-public-sheet {
            width: 80mm !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 4mm !important;
            border: none !important;
            box-shadow: none !important;
            background: #fff !important;
            color: #000 !important;
          }
        }
      `}</style>

      <div className="w-full max-w-md mx-auto space-y-4">
        {loading ? (
          <SkeletonCard />
        ) : error || !data ? (
          <Card padding="lg">
            <EmptyState title={t('receipt.invalid_title')} />
          </Card>
        ) : (
          <>
            <Card padding="lg" className="ak-public-sheet space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-ak-line">
                <div className="flex items-center gap-3 min-w-0">
                  {data.gym.logo_url && (
                    <img
                      src={data.gym.logo_url}
                      alt=""
                      className="w-11 h-11 rounded-xl object-contain bg-white border border-ak-line shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <h1 className="ak-title text-ak-ink truncate">{data.gym.name}</h1>
                    {data.gym.phone && (
                      <div className="ak-tiny text-ak-muted tabular-nums">{data.gym.phone}</div>
                    )}
                  </div>
                </div>
                {data.voided ? (
                  <StatusPill status="expired" label={t('receipt.voided_banner')} dot />
                ) : (
                  <StatusPill status="paid" label={t('status.paid')} dot />
                )}
              </div>

              <div className="text-center py-2 space-y-1">
                <div className="ak-tiny text-ak-muted">{t('receipt.amount_paid')}</div>
                <div className="ak-display text-ak-ink tabular-nums">
                  {money(data.amount, lang)}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-ak-line ak-small">
                <div className="flex justify-between gap-3">
                  <span className="text-ak-muted">{t('receipt.receipt_no')}</span>
                  <span className="font-mono font-semibold text-ak-ink">{data.receipt_number}</span>
                </div>
                {data.date && (
                  <div className="flex justify-between gap-3">
                    <span className="text-ak-muted">{t('receipt.date')}</span>
                    <span className="text-ak-ink tabular-nums">{shortDate(data.date, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-ak-muted">{t('receipt.member')}</span>
                  <span className="font-semibold text-ak-ink">
                    {data.member.first_name} · <span className="font-mono">{data.member.code}</span>
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-ak-muted">{t('receipt.mode')}</span>
                  <span className="text-ak-ink">{formatReceiptMode(data.payment_method, lang)}</span>
                </div>
                {data.plan && (
                  <>
                    <div className="flex justify-between gap-3">
                      <span className="text-ak-muted">{t('receipt.plan')}</span>
                      <span className="text-ak-ink font-semibold">{data.plan.name}</span>
                    </div>
                    {data.plan.valid_till && (
                      <div className="flex justify-between gap-3">
                        <span className="text-ak-muted">{t('receipt.valid_till')}</span>
                        <span className="text-ak-ink tabular-nums">{shortDate(data.plan.valid_till, lang)}</span>
                      </div>
                    )}
                  </>
                )}
                {data.remaining_due > 0 && (
                  <div className="flex justify-between gap-3 pt-2 border-t border-ak-line">
                    <span className="text-ak-muted">{t('receipt.remaining_due')}</span>
                    <span className="font-bold text-[var(--ak-amber-pill-ink)] tabular-nums">
                      {money(data.remaining_due, lang)}
                    </span>
                  </div>
                )}
              </div>

              {data.gst && (
                <div className="space-y-1.5 pt-3 border-t border-ak-line ak-tiny">
                  <div className="font-semibold text-ak-ink-2">{t('receipt.gst_details')}</div>
                  {data.gst.gstin && (
                    <div className="flex justify-between gap-2 text-ak-muted">
                      <span>GSTIN</span>
                      <span className="font-mono text-ak-ink">{data.gst.gstin}</span>
                    </div>
                  )}
                  {data.gst.sac_code && (
                    <div className="flex justify-between gap-2 text-ak-muted">
                      <span>{t('ui.sac', 'SAC')}</span>
                      <span className="font-mono text-ak-ink">{data.gst.sac_code}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 text-ak-muted">
                    <span>{t('receipt.taxable')}</span>
                    <span className="tabular-nums text-ak-ink">{money(data.gst.taxable_amount, lang)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-ak-muted">
                    <span>{t('ui.cgst', 'CGST (')}{data.gst.tax_rate / 2}%)</span>
                    <span className="tabular-nums text-ak-ink">{money(data.gst.cgst, lang)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-ak-muted">
                    <span>{t('ui.sgst', 'SGST (')}{data.gst.tax_rate / 2}%)</span>
                    <span className="tabular-nums text-ak-ink">{money(data.gst.sgst, lang)}</span>
                  </div>
                </div>
              )}

              {data.footer && (
                <div className="pt-3 border-t border-ak-line text-center ak-tiny text-ak-muted">
                  {data.footer}
                </div>
              )}
            </Card>

            <div className="ak-public-no-print">
              <Button
                variant="secondary"
                size="lg"
                fullWidth
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                {t('counter.print')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
