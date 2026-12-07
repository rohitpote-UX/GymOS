import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Minus, Plus } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Button, ChoiceChips, IconButton, MoneyField, Sheet, StepHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { money } from '../../lib/formatters';
import { upiLink } from '../../lib/upi';
import { BuyerPicker, type Buyer } from './BuyerPicker';
import { SaleDone, type SoldOrder } from './SaleDone';
import type { Shop } from './useShop';

type Step = 'cart' | 'pay' | 'done';
type Mode = 'cash' | 'upi' | 'card';

const EMPTY_BUYER: Buyer = { type: 'walk_in', name: '', phone: '' };

/** Cart → who & pay → done. One sheet, one red button per step. */
export function CartSheet({ open, shop, onClose }: { open: boolean; shop: Shop; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { user } = useAuth();
  const settings = (user?.gym?.settings || {}) as Record<string, unknown>;
  const upiId = typeof settings.upi_id === 'string' ? settings.upi_id.trim() : '';
  const payee = (typeof settings.upi_payee_name === 'string' && settings.upi_payee_name.trim()) || user?.gym?.name || 'Gym';

  const [step, setStep] = useState<Step>('cart');
  const [discount, setDiscount] = useState<number | ''>('');
  const [showDiscount, setShowDiscount] = useState(false);
  const [buyer, setBuyer] = useState<Buyer>(EMPTY_BUYER);
  const [mode, setMode] = useState<Mode>('cash');
  const [paid, setPaid] = useState<number | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<SoldOrder | null>(null);

  const total = shop.totalFor(Number(discount) || 0);
  const isMember = buyer.type === 'member';

  useEffect(() => {
    if (open && step !== 'done') setStep('cart');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Walk-ins always pay in full; members may keep a balance.
  useEffect(() => {
    if (!isMember || paid === '' || Number(paid) > total) setPaid(total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, isMember]);

  const reset = () => {
    setStep('cart');
    setDiscount('');
    setShowDiscount(false);
    setBuyer(EMPTY_BUYER);
    setMode('cash');
    setPaid('');
    setError(null);
    setOrder(null);
  };

  const close = () => {
    if (step === 'done') reset();
    onClose();
  };

  const checkout = async () => {
    if (isMember && !buyer.memberId) {
      setError(t('shop.pick_member', 'Pick the member first.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/pos/checkout', {
        branch_id: shop.branchId,
        payment_method: mode,
        paid_amount: isMember ? Number(paid) || 0 : total,
        order_discount: Number(discount) || 0,
        items: shop.cart.map((l) => ({ product_id: l.product.id, quantity: l.quantity, unit_price: l.unitPrice })),
        ...(isMember
          ? { member_id: buyer.memberId }
          : { customer_name: buyer.name.trim() || undefined, customer_phone: buyer.phone.trim() || undefined }),
      });
      setOrder(res.data.order);
      shop.finishSale();
      setStep('done');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const balance = isMember ? Math.max(0, Math.round((total - (Number(paid) || 0)) * 100) / 100) : 0;

  return (
    <Sheet open={open} onClose={close} title={step === 'done' ? undefined : t('shop.cart', 'Cart')}>
      {step === 'cart' && (
        <div className="space-y-3">
          <div className="divide-y divide-ak-line">
            {shop.cart.map((l) => (
              <div key={l.product.id} className="flex items-center gap-2 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="ak-body font-semibold text-ak-ink truncate">{l.product.name}</p>
                  <p className="ak-small text-ak-muted">{money(l.unitPrice * l.quantity, lang)}</p>
                </div>
                <IconButton
                  size="sm"
                  variant="surface"
                  label={t('shop.less', 'One less')}
                  icon={<Minus size={16} />}
                  onClick={() => shop.setQty(l.product.id, l.quantity - 1)}
                />
                <span className="w-7 text-center ak-body font-bold text-ak-ink" aria-live="polite">
                  {l.quantity}
                </span>
                <IconButton
                  size="sm"
                  variant="surface"
                  label={t('shop.more', 'One more')}
                  icon={<Plus size={16} />}
                  disabled={l.quantity >= l.stock}
                  onClick={() => shop.setQty(l.product.id, l.quantity + 1)}
                />
              </div>
            ))}
          </div>
          {showDiscount ? (
            <MoneyField label={t('shop.discount', 'Discount')} value={discount} onChange={setDiscount} max={shop.subtotal} />
          ) : (
            <button
              type="button"
              className="ak-small font-semibold text-ak-ink-2 underline cursor-pointer min-h-11"
              onClick={() => setShowDiscount(true)}
            >
              {t('shop.add_discount', 'Add discount')}
            </button>
          )}
          <TotalLine label={t('shop.total', 'Total')} value={money(total, lang)} />
          <Button size="lg" fullWidth disabled={shop.cart.length === 0} onClick={() => setStep('pay')}>
            {t('shop.next_pay', 'Next: payment')}
          </Button>
        </div>
      )}

      {step === 'pay' && (
        <div className="space-y-4">
          <StepHeader step={2} total={2} title={t('shop.pay_title', 'Who & payment')} onBack={() => setStep('cart')} />
          <BuyerPicker buyer={buyer} onChange={setBuyer} />
          <ChoiceChips
            label={t('shop.pay_by', 'Paid by')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'cash', label: t('shop.cash', 'Cash') },
              { value: 'upi', label: t('shop.upi', 'UPI') },
              { value: 'card', label: t('shop.card', 'Card') },
            ]}
          />
          {isMember && (
            <MoneyField
              label={t('shop.paid_now', 'Paid now')}
              value={paid}
              onChange={setPaid}
              fullAmount={total}
              max={total}
              hint={balance > 0 ? t('shop.balance_hint', '{{amount}} will be added as udhar', { amount: money(balance, lang) }) : undefined}
            />
          )}
          {mode === 'upi' && upiId && total > 0 && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-ak-line bg-white p-4">
              <QRCodeSVG value={upiLink({ pa: upiId, pn: payee, am: isMember ? Number(paid) || 0 : total, tn: 'Shop sale' })} size={180} />
              <p className="ak-small text-ak-muted">{t('shop.scan_to_pay', 'Ask the buyer to scan and pay')}</p>
            </div>
          )}
          <TotalLine label={t('shop.total', 'Total')} value={money(total, lang)} />
          {error && (
            <p role="alert" className="ak-small text-ak-danger">
              {error}
            </p>
          )}
          <Button size="lg" fullWidth loading={busy} onClick={checkout}>
            {mode === 'upi' ? t('shop.got_upi', 'Money received, finish') : t('shop.finish', 'Finish sale')}
          </Button>
        </div>
      )}

      {step === 'done' && order && (
        <SaleDone
          order={order}
          onNew={() => {
            reset();
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-t border-ak-line pt-3">
      <span className="ak-body font-semibold text-ak-ink-2">{label}</span>
      <span className="text-2xl font-bold text-ak-ink">{value}</span>
    </div>
  );
}
