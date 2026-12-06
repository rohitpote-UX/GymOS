import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonCard, StepHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import StepPay from './StepPay';
import StepWhat from './StepWhat';
import StepWho from './StepWho';
import SuccessScreen from './SuccessScreen';
import UpiQr from './UpiQr';
import { useCounter } from './useCounter';

export default function CounterPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const canRecord =
    user?.role === 'super_admin' ||
    user?.role === 'gym_owner' ||
    Boolean(user?.permissions?.includes('*') || user?.permissions?.includes('payments.record'));

  const counter = useCounter();

  if (user && !canRecord) {
    return <Navigate to="/" replace />;
  }

  const stepMeta = (() => {
    switch (counter.step) {
      case 'who':
        return { n: 1, title: t('counter.step_who') };
      case 'what':
        return { n: 2, title: t('counter.step_what') };
      case 'pay':
      case 'upi':
        return { n: 3, title: t('counter.step_pay') };
      case 'success':
        return { n: 3, title: t('counter.title') };
    }
  })();

  return (
    <div className="min-h-screen bg-ak-chalk text-ak-ink">
      <div className="w-full max-w-lg mx-auto px-4 py-4 sm:py-6 space-y-5">
        {counter.step !== 'success' && (
          <StepHeader
            step={stepMeta.n}
            total={3}
            title={stepMeta.title}
            onBack={counter.handleBack}
            right={
              <Button variant="ghost" size="sm" onClick={counter.handleCancel}>
                {t('common.cancel')}
              </Button>
            }
          />
        )}

        {counter.loadingContext ? (
          <div className="space-y-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : counter.step === 'who' ? (
          <StepWho
            recentToday={counter.recentToday}
            onSelectMember={counter.handleSelectMember}
          />
        ) : counter.step === 'what' && counter.member ? (
          <StepWhat
            member={counter.member}
            plans={counter.plans}
            queryMode={counter.queryMode}
            onSelect={counter.handleSelectAction}
          />
        ) : counter.step === 'pay' && counter.member && counter.action ? (
          <StepPay
            member={counter.member}
            action={counter.action}
            amount={counter.amount}
            setAmount={counter.setAmount}
            discountAmount={counter.discountAmount}
            setDiscountAmount={counter.setDiscountAmount}
            discountReason={counter.discountReason}
            setDiscountReason={counter.setDiscountReason}
            dueDate={counter.dueDate}
            setDueDate={counter.setDueDate}
            paymentMode={counter.paymentMode}
            setPaymentMode={counter.setPaymentMode}
            netPayable={counter.netPayable}
            paidNumeric={counter.paidNumeric}
            isPartial={counter.isPartial}
            submitting={counter.submitting}
            payError={counter.payError}
            dupSale={counter.dupSale}
            upiId={counter.upiId}
            isOwner={counter.isOwner}
            addDaysIso={counter.addDaysIso}
            onSubmit={counter.submitPayment}
          />
        ) : counter.step === 'upi' && counter.member && counter.action && counter.upiId ? (
          <UpiQr
            upiId={counter.upiId}
            payeeName={counter.upiPayeeName}
            amount={counter.paidNumeric}
            member={counter.member}
            action={counter.action}
            utrLast4={counter.utrLast4}
            setUtrLast4={counter.setUtrLast4}
            submitting={counter.submitting}
            onConfirm={() => counter.submitPayment({ confirmUpi: true })}
          />
        ) : counter.step === 'success' && counter.receipt ? (
          <SuccessScreen
            receipt={counter.receipt}
            gymName={counter.gymName}
            receiptFooter={counter.receiptFooter}
            receiptLangPref={counter.receiptLangPref}
            onVoid={counter.handleVoidReceipt}
            onNextPerson={counter.resetToWho}
          />
        ) : null}
      </div>
    </div>
  );
}
