import React, { Suspense, lazy, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  MoreHorizontal,
  QrCode,
  Receipt,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMemberPass } from '../../features/pass/useMemberPass';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import { Button, Card, Sheet, SkeletonCard } from '../../components/ui';
import { TodayTab } from './TodayTab';
import { usePortalData } from './hooks/usePortalData';
import type { ActiveExerciseVideo, MemberInvoice, MemberTabId } from './types';

const PassTab = lazy(() => import('./PassTab'));
const ProgressTab = lazy(() => import('./ProgressTab'));
const PayTab = lazy(() => import('./PayTab'));
const MoreTab = lazy(() => import('./MoreTab'));

const WorkoutStepper = lazy(() => import('./modals/WorkoutStepper'));
const MeasurementsSheet = lazy(() => import('./modals/MeasurementsSheet'));
const ExerciseVideo = lazy(() => import('./modals/ExerciseVideo'));
const BigPass = lazy(() => import('./modals/BigPass'));
const RenewRequest = lazy(() => import('./modals/RenewRequest'));
const InvoiceReceipt = lazy(() => import('./modals/InvoiceReceipt'));

export const MemberApp: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, isOnline } = useAuth();
  const portal = usePortalData(user?.id);

  const [activeTab, setActiveTab] = useState<MemberTabId>('today');
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<ActiveExerciseVideo | null>(null);
  const [bigPassOpen, setBigPassOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<MemberInvoice | null>(null);
  const [savingConsent, setSavingConsent] = useState(false);

  const profile = portal.bootstrap?.profile ?? null;
  const { value: passQrValue } = useMemberPass(profile?.id, profile?.member_code);

  const ensureProgressData = useCallback(() => {
    portal.loadAttendance();
    portal.loadProgress();
  }, [portal.loadAttendance, portal.loadProgress]);

  const ensurePayData = useCallback(() => {
    portal.loadPayments();
  }, [portal.loadPayments]);

  const handleConsentAccept = async () => {
    setSavingConsent(true);
    try {
      await portal.acceptConsent();
    } finally {
      setSavingConsent(false);
    }
  };

  const navItems: Array<{
    id: MemberTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: boolean;
  }> = [
    { id: 'today', label: t('member_app.tab_today', 'Today'), icon: Flame },
    { id: 'pass', label: t('member_app.tab_pass', 'Pass'), icon: QrCode },
    { id: 'progress', label: t('member_app.tab_progress', 'Progress'), icon: TrendingUp },
    { id: 'pay', label: t('member_app.tab_pay', 'Pay'), icon: Receipt, badge: Boolean(profile && profile.due > 0) },
    { id: 'more', label: t('member_app.tab_more', 'More'), icon: MoreHorizontal },
  ];

  const cachedTimeStr = portal.lastCachedAt
    ? new Date(portal.lastCachedAt).toLocaleTimeString(i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className="min-h-screen bg-ak-bg text-ak-ink pb-24 sm:pb-8">
      <header className="sticky top-0 z-20 bg-ak-bg/95 backdrop-blur border-b border-ak-line">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="ak-h2 text-ak-ink truncate">{profile?.gym_name || user?.gym?.name || t('common.app_title', 'Gym Business OS')}</h1>
            {profile?.branch_name && <p className="ak-small text-ak-muted truncate">{profile.branch_name}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher variant="pill" />
            <ThemeSwitcher variant="pill" />
          </div>
        </div>
        <div className="hidden sm:flex max-w-3xl mx-auto px-4 pb-2 gap-2">
          {navItems.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl ak-small font-semibold flex items-center gap-2 cursor-pointer transition-colors relative ${
                activeTab === id ? 'bg-ak-red-solid text-white' : 'bg-ak-surface text-ak-ink-2 border border-ak-line hover:bg-ak-sunken'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {badge && <span className="w-2 h-2 rounded-full bg-ak-amber" aria-hidden="true" />}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {(!isOnline || portal.isCachedFallback) && cachedTimeStr && (
          <div className="p-3 rounded-xl bg-ak-amber-tint border border-ak-line ak-small text-ak-ink flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-ak-amber" />
            <span>{t('member_app.offline_cached', { time: cachedTimeStr, defaultValue: `Offline · last updated ${cachedTimeStr}` })}</span>
          </div>
        )}
        {portal.notice && (
          <div className="p-3 rounded-xl bg-ak-green-tint border border-ak-line ak-small text-[var(--ak-green-pill-ink)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{portal.notice}</span></div>
            <button type="button" onClick={() => portal.setNotice(null)} className="p-1 cursor-pointer" aria-label={t('ui.dismiss', 'Dismiss')}><X className="w-4 h-4" /></button>
          </div>
        )}
        {portal.error && (
          <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{portal.error}</span></div>
            <button type="button" onClick={() => portal.setError(null)} className="p-1 cursor-pointer" aria-label={t('ui.dismiss', 'Dismiss')}><X className="w-4 h-4" /></button>
          </div>
        )}

        {portal.loading && !portal.bootstrap ? (
          <div className="space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !portal.bootstrap ? (
          <Card padding="lg" className="text-center space-y-3">
            <p className="ak-body text-ak-ink-2">
              {portal.error || 'Unable to load member profile right now.'}
            </p>
            <Button onClick={() => portal.fetchBootstrap()}>{t('ui.retry', 'Retry')}</Button>
          </Card>
        ) : (
          <Suspense fallback={<SkeletonCard />}>
            {activeTab === 'today' && (
              <TodayTab
                data={portal.bootstrap}
                onStartWorkout={() => setWorkoutOpen(true)}
                onSelectVideo={setActiveVideo}
                onIncrementWater={portal.incrementWater}
                onToggleMeal={portal.toggleMeal}
                onOpenPass={() => setActiveTab('pass')}
                onOpenPay={() => setActiveTab('pay')}
                onOpenDietMore={() => setActiveTab('more')}
              />
            )}

            {activeTab === 'pass' && (
              <PassTab
                profile={portal.bootstrap.profile}
                onEnlarge={() => setBigPassOpen(true)}
                onOpenRenew={() => setRenewOpen(true)}
              />
            )}

            {activeTab === 'progress' && (
              <ProgressTab
                weekVisits={portal.bootstrap.week_visits}
                weekTarget={portal.bootstrap.week_target}
                streak={portal.bootstrap.streak}
                attendance={portal.attendance}
                progressLogs={portal.progressLogs}
                onEnsureLoaded={ensureProgressData}
                onUpdateWeeklyGoal={portal.updateWeeklyGoal}
                onOpenRecord={() => setMeasurementsOpen(true)}
              />
            )}

            {activeTab === 'pay' && (
              <PayTab
                profile={portal.bootstrap.profile}
                invoices={portal.invoices}
                payments={portal.payments}
                onlinePayAvailable={portal.onlinePayAvailable}
                payingInvoiceId={portal.payingInvoiceId}
                onEnsureLoaded={ensurePayData}
                onPayOnline={portal.payInvoiceOnline}
                onSelectInvoice={setReceiptInvoice}
                onOpenRenew={() => setRenewOpen(true)}
              />
            )}

            {activeTab === 'more' && (
              <MoreTab
                profile={portal.bootstrap.profile}
                todayDiet={portal.bootstrap.today.today_diet}
                attendance={portal.attendance}
                onEnsureAttendance={portal.loadAttendance}
                onToggleMeal={portal.toggleMeal}
                onNotice={portal.setNotice}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Mobile Bottom 5-Tab Navigation */}
      <nav
        aria-label={t('ui.member_navigation', 'Member navigation')}
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-ak-surface border-t border-ak-line grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[58px] py-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer relative ${
                active ? 'text-ak-red font-semibold' : 'text-ak-muted'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge && (
                  <span
                    className="w-2 h-2 rounded-full bg-ak-red-solid absolute -top-0.5 -right-1"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="ak-tiny leading-tight truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* First-Login Privacy Consent Sheet */}
      {portal.bootstrap && !portal.bootstrap.profile.app_consent_at && (
        <Sheet
          open
          onClose={() => {}}
          closeOnBackdrop={false}
          title={t('member_app.consent_title', 'Your data, your gym')}
        >
          <div className="space-y-4">
            <p className="ak-body text-ak-ink-2 leading-relaxed">
              {t('member_app.consent_body', {
                gym: portal.bootstrap.profile.gym_name || 'your gym',
                defaultValue: `This app keeps your workouts, measurements and attendance to track your progress at ${
                  portal.bootstrap.profile.gym_name || 'your gym'
                }. You can request download or deletion anytime under More.`,
              })}
            </p>
            <Button size="lg" fullWidth loading={savingConsent} onClick={handleConsentAccept}>
              {t('member_app.consent_agree', 'Agree & Continue')}
            </Button>
          </div>
        </Sheet>
      )}

      {/* Lazy Modals */}
      <Suspense fallback={null}>
        {workoutOpen && portal.bootstrap?.today.today_workout && (
          <WorkoutStepper
            open={workoutOpen}
            onClose={() => setWorkoutOpen(false)}
            workout={portal.bootstrap.today.today_workout}
            onLogSet={portal.logSet}
            onComplete={portal.completeWorkout}
          />
        )}
        {measurementsOpen && (
          <MeasurementsSheet
            open={measurementsOpen}
            onClose={() => setMeasurementsOpen(false)}
            onSave={portal.saveProgress}
          />
        )}
        {activeVideo && (
          <ExerciseVideo video={activeVideo} onClose={() => setActiveVideo(null)} />
        )}
        {bigPassOpen && profile && (
          <BigPass
            open={bigPassOpen}
            onClose={() => setBigPassOpen(false)}
            qrValue={passQrValue}
            memberCode={profile.member_code}
          />
        )}
        {renewOpen && (
          <RenewRequest
            open={renewOpen}
            onClose={() => setRenewOpen(false)}
            plans={portal.plans}
            onLoadPlans={portal.loadPlans}
            onSubmit={portal.submitRenewal}
          />
        )}
        {receiptInvoice && (
          <InvoiceReceipt invoice={receiptInvoice} onClose={() => setReceiptInvoice(null)} />
        )}
      </Suspense>
    </div>
  );
};

export default MemberApp;
