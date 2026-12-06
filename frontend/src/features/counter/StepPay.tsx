import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, Field } from '../../components/ui';
import { money } from '../../lib/formatters';
import type { DuplicateSalePrompt } from './useCounter';
import type { CounterMemberDetail, CounterSelection, PaymentMode } from './types';

interface StepPayProps {
  member: CounterMemberDetail;
  action: CounterSelection;
  amount: string;
  setAmount: (val: string) => void;
  discountAmount: string;
  setDiscountAmount: (val: string) => void;
  discountReason: string;
  setDiscountReason: (val: string) => void;
  dueDate: string;
  setDueDate: (val: string) => void;
  paymentMode: PaymentMode;
  setPaymentMode: (mode: PaymentMode) => void;
  netPayable: number;
  paidNumeric: number;
  isPartial: boolean;
  submitting: boolean;
  payError: string | null;
  dupSale: DuplicateSalePrompt | null;
  upiId: string;
  isOwner: boolean;
  addDaysIso: (days: number) => string;
  onSubmit: (options?: { force?: boolean }) => void;
}

export default function StepPay({
  member,
  action,
  amount,
  setAmount,
  discountAmount,
  setDiscountAmount,
  discountReason,
  setDiscountReason,
  dueDate,
  setDueDate,
  paymentMode,
  setPaymentMode,
  netPayable,
  paidNumeric,
  isPartial,
  submitting,
  payError,
  dupSale,
  upiId,
  isOwner,
  addDaysIso,
  onSubmit,
}: StepPayProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const amountInputId = useId();
  const [showMoreModes, setShowMoreModes] = useState(
    paymentMode === 'bank_transfer' || paymentMode === 'cheque'
  );
  const [showDiscount, setShowDiscount] = useState(Boolean(parseFloat(discountAmount || '0') > 0));
  const [showDatePicker, setShowDatePicker] = useState(false);

  const canDiscount = action.kind === 'renew' || action.kind === 'new';
  const isDueFlow = action.kind === 'due' || action.kind === 'other';
  const fullName = `${member.first_name} ${member.last_name || ''}`.trim();

  const halfAmount = netPayable > 0 ? Math.round((netPayable / 2) * 100) / 100 : 0;
  const presetDates = [
    { days: 3, label: t('counter.in_3_days'), iso: addDaysIso(3) },
    { days: 7, label: t('counter.in_7_days'), iso: addDaysIso(7) },
    { days: 15, label: t('counter.in_15_days'), iso: addDaysIso(15) },
  ];

  const primaryCtaLabel = action.kind === 'renew'
    ? t('counter.renew_cta', { amount: money(paidNumeric, lang) })
    : t('counter.take_cta', { amount: money(paidNumeric, lang) });

  return (
    <div className="space-y-4">
      <Card variant="sunken" padding="sm" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="ak-body font-bold text-ak-ink truncate">{fullName}</div>
          <div className="ak-tiny text-ak-muted truncate tabular-nums">{action.label}</div>
        </div>
        {netPayable > 0 && (
          <div className="ak-title font-bold text-ak-ink tabular-nums shrink-0">
            {money(netPayable, lang)}
          </div>
        )}
      </Card>

      {dupSale && (
        <div className="p-3.5 rounded-xl bg-ak-amber-tint border border-ak-line space-y-2.5">
          <div className="ak-small font-semibold text-ak-ink">{dupSale.message}</div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/members/${dupSale.memberId}`}>
              <Button size="sm" variant="secondary">
                {t('counter.open_it')}
              </Button>
            </Link>
            <Button
              size="sm"
              variant="primary"
              loading={submitting}
              onClick={() => onSubmit({ force: true })}
            >
              {t('members.sell_again')}
            </Button>
          </div>
        </div>
      )}

      {payError && (
        <div role="alert" className="p-3.5 rounded-xl bg-ak-danger-tint border border-ak-line ak-small font-semibold text-[var(--ak-danger-pill-ink)]">
          {payError}
        </div>
      )}

      {/* Amount input + quick set chips */}
      <div className="space-y-2">
        <label htmlFor={amountInputId} className="ak-small font-semibold text-ak-ink-2 block">
          {t('counter.amount_label')}
        </label>
        <div className="flex items-center gap-2 min-h-[56px] px-4 rounded-xl bg-ak-surface border border-ak-line focus-within:border-ak-red focus-within:ring-2 focus-within:ring-ak-red/20">
          <span className="ak-title text-ak-muted select-none shrink-0" aria-hidden="true">₹</span>
          <input
            id={amountInputId}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="w-full min-w-0 bg-transparent text-ak-ink ak-display tabular-nums placeholder:text-ak-muted focus:outline-none py-1.5"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {netPayable > 0 && (
            <button
              type="button"
              onClick={() => setAmount(String(netPayable))}
              className="min-h-[44px] px-3.5 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink ak-small font-semibold tabular-nums cursor-pointer"
            >
              {t('ui.full')} ({money(netPayable, lang)})
            </button>
          )}
          {halfAmount > 0 && (
            <button
              type="button"
              onClick={() => setAmount(String(halfAmount))}
              className="min-h-[44px] px-3.5 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink-2 hover:text-ak-ink ak-small font-semibold tabular-nums cursor-pointer"
            >
              {t('counter.half')} ({money(halfAmount, lang)})
            </button>
          )}
          {isDueFlow && (
            <>
              <button
                type="button"
                onClick={() => setAmount(String(netPayable > 0 ? Math.min(500, netPayable) : 500))}
                className="min-h-[44px] px-3.5 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink-2 hover:text-ak-ink ak-small font-semibold tabular-nums cursor-pointer"
              >
                ₹500
              </button>
              <button
                type="button"
                onClick={() => setAmount(String(netPayable > 0 ? Math.min(1000, netPayable) : 1000))}
                className="min-h-[44px] px-3.5 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink-2 hover:text-ak-ink ak-small font-semibold tabular-nums cursor-pointer"
              >
                ₹1,000
              </button>
            </>
          )}
        </div>
      </div>

      {/* Discount toggle (renew / new only) */}
      {canDiscount && (
        <div>
          {!showDiscount ? (
            <button
              type="button"
              onClick={() => setShowDiscount(true)}
              className="ak-small font-semibold text-ak-red cursor-pointer min-h-[40px]"
            >
              {t('counter.give_discount')}
            </button>
          ) : (
            <Card variant="sunken" padding="sm" className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="ak-small font-semibold text-ak-ink">{t('members.discount_label')}</span>
                <button
                  type="button"
                  onClick={() => {
                    setDiscountAmount('');
                    setDiscountReason('');
                    setShowDiscount(false);
                  }}
                  className="ak-tiny font-semibold text-ak-muted cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
              </div>
              <Field
                label={t('members.discount_label')}
                type="number"
                inputMode="decimal"
                value={discountAmount}
                onChange={(e) => {
                  const val = e.target.value;
                  setDiscountAmount(val);
                  const num = Math.max(0, parseFloat(val || '0') || 0);
                  setAmount(String(Math.max(0, action.totalAmount - num)));
                }}
              />
              {parseFloat(discountAmount || '0') > 0 && (
                <Field
                  label={t('members.discount_reason')}
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                />
              )}
            </Card>
          )}
        </div>
      )}

      {/* Next due date picker when partial payment */}
      {isPartial && (
        <div className="space-y-2">
          <div className="ak-small font-semibold text-ak-ink-2">{t('counter.when_pay_rest')}</div>
          <div className="grid grid-cols-4 gap-2">
            {presetDates.map((p) => {
              const selected = !showDatePicker && dueDate === p.iso;
              return (
                <button
                  key={p.days}
                  type="button"
                  onClick={() => {
                    setShowDatePicker(false);
                    setDueDate(p.iso);
                  }}
                  className={[
                    'min-h-[44px] px-2 rounded-xl border ak-small font-semibold tabular-nums cursor-pointer transition-colors',
                    selected
                      ? 'bg-ak-ink text-ak-chalk border-ak-ink'
                      : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken',
                  ].join(' ')}
                >
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowDatePicker((v) => !v)}
              className={[
                'min-h-[44px] px-2 rounded-xl border ak-small font-semibold cursor-pointer transition-colors',
                showDatePicker
                  ? 'bg-ak-ink text-ak-chalk border-ak-ink'
                  : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken',
              ].join(' ')}
            >
              {t('counter.pick_date')}
            </button>
          </div>
          {showDatePicker && (
            <Field
              label={t('members.due_date')}
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          )}
        </div>
      )}

      {/* Payment Mode: 3 big buttons + More link */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="ak-small font-semibold text-ak-ink-2">{t('counter.mode_label')}</span>
          <button
            type="button"
            onClick={() => setShowMoreModes((v) => !v)}
            className="ak-small font-semibold text-ak-muted hover:text-ak-ink cursor-pointer"
          >
            {t('counter.more_modes')}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'cash', label: t('today.cash') },
            { id: 'upi', label: t('today.upi') },
            { id: 'card', label: t('today.card') },
          ] as const).map((opt) => {
            const active = paymentMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPaymentMode(opt.id)}
                className={[
                  'min-h-[52px] px-3 rounded-xl border ak-body font-bold cursor-pointer transition-colors',
                  active
                    ? 'bg-ak-ink text-ak-chalk border-ak-ink'
                    : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken',
                ].join(' ')}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {showMoreModes && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {([
              { id: 'bank_transfer', label: t('today.bank_transfer') },
              { id: 'cheque', label: t('counter.cheque') },
            ] as const).map((opt) => {
              const active = paymentMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPaymentMode(opt.id)}
                  className={[
                    'min-h-[44px] px-3 rounded-xl border ak-small font-semibold cursor-pointer transition-colors',
                    active
                      ? 'bg-ak-ink text-ak-chalk border-ak-ink'
                      : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {paymentMode === 'upi' && !upiId && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-ak-sunken border border-ak-line ak-tiny text-ak-muted">
            <span>{t('counter.no_upi_hint')}</span>
            {isOwner && (
              <Link to="/settings" className="font-semibold text-ak-red underline">
                {t('counter.add_upi_in_settings')}
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Primary red action button (52px+) */}
      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={paidNumeric <= 0 || submitting}
          onClick={() => onSubmit()}
          className="min-h-[54px] ak-title"
        >
          {primaryCtaLabel}
        </Button>
      </div>
    </div>
  );
}
