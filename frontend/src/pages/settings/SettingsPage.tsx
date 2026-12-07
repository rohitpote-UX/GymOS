import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Building2, CreditCard, Globe2, IdCard, LayoutGrid, Printer, Receipt, Store, Ticket, Users, Wallet } from 'lucide-react';
import { ListRow, PageHeader, SkeletonRow } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { ModulesSheet, OnlinePaymentsSheet } from './OwnerSheets';
import { GstSheet, GymDetailsSheet, UpiSheet } from './SettingsForms';
import { LanguageSheet, ReceiptSheet } from './ReceiptLanguage';
import { useGymSettings } from './useGymSettings';

type Form = 'gym' | 'upi' | 'gst' | 'receipt' | 'language' | 'modules' | 'online' | null;

const LANG_NAME: Record<string, string> = { en: 'English', hi: 'हिंदी', mr: 'मराठी' };

/** Settings as a short list; each row opens its own small form. */
export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const s = useGymSettings();
  const [form, setForm] = useState<Form>(null);
  const isOwner = user?.role === 'gym_owner' || user?.role === 'super_admin';
  const st = s.data?.settings || {};

  const icon = (node: ReactNode) => (
    <span className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-ink-2 flex items-center justify-center">{node}</span>
  );
  const receiptLang = s.str('receipt_language');

  const gymRows = [
    { key: 'gym', icon: <IdCard size={20} />, title: t('set.gym_details', 'Gym details'), sub: s.data?.gym.name },
    {
      key: 'upi',
      icon: <Wallet size={20} />,
      title: t('set.upi', 'UPI for payments'),
      sub: s.str('upi_id') || t('set.not_set', 'Not set yet'),
    },
    {
      key: 'gst',
      icon: <Receipt size={20} />,
      title: t('set.gst', 'GST & bills'),
      sub: st.gst_enabled ? `GST ${Number(st.gst_rate ?? st.tax_rate ?? 0)}% · ${s.str('gstin') || '—'}` : t('set.gst_off', 'No GST'),
    },
    {
      key: 'receipt',
      icon: <Printer size={20} />,
      title: t('set.receipt', 'Receipt & printer'),
      sub: receiptLang && receiptLang !== 'member' ? LANG_NAME[receiptLang] : t('set.lang_member', "Member's language"),
    },
    {
      key: 'language',
      icon: <Globe2 size={20} />,
      title: t('set.language', 'App language'),
      sub: LANG_NAME[i18n.language] ?? i18n.language,
    },
  ] as const;

  const links = [
    { to: '/plans', icon: <Ticket size={20} />, title: t('plans.title', 'Plans') },
    { to: '/staff', icon: <Users size={20} />, title: t('staffx.title', 'Staff') },
    { to: '/branches', icon: <Building2 size={20} />, title: t('set.branches', 'Branches') },
    { to: '/reminders', icon: <Bell size={20} />, title: t('set.reminders', 'Reminders') },
    { to: '/inventory', icon: <Store size={20} />, title: t('stock.title', 'Stock') },
  ];

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4 space-y-5 pb-10">
      <PageHeader title={t('set.title', 'Settings')} />

      {!s.data ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="ak-small font-semibold text-ak-muted px-1">{t('set.your_gym', 'Your gym')}</h2>
            <div className="ak-card">
              {gymRows.map((r) => (
                <ListRow
                  key={r.key}
                  divided
                  chevron
                  leading={icon(r.icon)}
                  title={r.title}
                  subtitle={r.sub}
                  onClick={() => setForm(r.key)}
                />
              ))}
            </div>
          </section>

          {isOwner && (
            <section className="space-y-2">
              <h2 className="ak-small font-semibold text-ak-muted px-1">{t('set.owner_only', 'Owner only')}</h2>
              <div className="ak-card">
                <ListRow
                  divided
                  chevron
                  leading={icon(<LayoutGrid size={20} />)}
                  title={t('set.modules', 'Parts of the app')}
                  subtitle={t('set.modules_sub', 'Show or hide Shop, Enquiries and more')}
                  onClick={() => setForm('modules')}
                />
                <ListRow
                  divided
                  chevron
                  leading={icon(<CreditCard size={20} />)}
                  title={t('set.online', 'Online payments')}
                  subtitle={t('set.online_sub', 'Your Razorpay account')}
                  onClick={() => setForm('online')}
                />
                <ListRow
                  divided
                  chevron
                  leading={icon(<CreditCard size={20} />)}
                  title={t('set.subscription', 'App subscription')}
                  onClick={() => navigate('/billing')}
                />
              </div>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="ak-small font-semibold text-ak-muted px-1">{t('set.more_places', 'Also set up')}</h2>
            <div className="ak-card">
              {links.map((l) => (
                <ListRow key={l.to} divided chevron leading={icon(l.icon)} title={l.title} onClick={() => navigate(l.to)} />
              ))}
            </div>
          </section>
        </>
      )}

      <GymDetailsSheet open={form === 'gym'} s={s} onClose={() => setForm(null)} />
      <UpiSheet open={form === 'upi'} s={s} onClose={() => setForm(null)} />
      <GstSheet open={form === 'gst'} s={s} onClose={() => setForm(null)} />
      <ReceiptSheet open={form === 'receipt'} s={s} onClose={() => setForm(null)} />
      <LanguageSheet open={form === 'language'} onClose={() => setForm(null)} />
      {isOwner && <ModulesSheet open={form === 'modules'} onClose={() => setForm(null)} />}
      {isOwner && <OnlinePaymentsSheet open={form === 'online'} onClose={() => setForm(null)} />}
    </div>
  );
}
