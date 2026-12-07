import { useTranslation } from 'react-i18next';
import React from 'react';
import { Clock, CreditCard, Dumbbell, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export const PlanExpired: React.FC = () => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-ak-surface text-slate-900 dark:text-white flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-ak-surface border border-amber-500/30 rounded-2xl p-8 text-center space-y-6 shadow-[var(--ak-shadow-card)] relative overflow-hidden">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('ui.subscription_plan_ended', 'Subscription Plan Ended')}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            {t('ui.the_subscription_license_for', 'The subscription license for')} <strong className="text-slate-900 dark:text-white">{user?.gym?.name}</strong> {t('ui.has_expired_all_gym_member', 'has expired. All gym member records and attendance data are safely preserved.')}
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
          <p>
            {t('ui.please_renew_your_plan_to', 'Please renew your plan to resume front-desk check-in, fee collections, and WhatsApp messaging.')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            to="/billing"
            className="px-6 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-[var(--ak-shadow-card)]"
          >
            <CreditCard className="w-4 h-4" />
            <span>{t('ui.renew_plan_via_razorpay', 'Renew Plan via Razorpay')}</span>
          </Link>

          <button
            onClick={() => logout()}
            className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('ui.sign_out', 'Sign Out')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlanExpired;
