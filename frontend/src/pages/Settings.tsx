import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Globe,
  Image,
  Layers,
  Lock,
  Palette,
  QrCode,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { upiLink } from '../lib/upi';
import { useAuth } from '../context/AuthContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';

export const Settings: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, refreshMe, setLanguage } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Settings State
  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstin, setGstin] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [gstInclusive, setGstInclusive] = useState(true);
  const [sacCode, setSacCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiPayeeName, setUpiPayeeName] = useState('');
  const [receiptFooter, setReceiptFooter] = useState('');
  const [receiptLanguage, setReceiptLanguage] = useState<'member' | 'en' | 'hi' | 'mr'>('member');
  const [tagline, setTagline] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0f172a');
  const [accentColor, setAccentColor] = useState('#10b981');

  // Module Configuration State
  const [modulesLoading, setModulesLoading] = useState(false);

  // Owner-only Razorpay Online Payments State
  const [opLoading, setOpLoading] = useState(false);
  const [opSaving, setOpSaving] = useState(false);
  const [opTesting, setOpTesting] = useState(false);
  const [opEnabled, setOpEnabled] = useState(false);
  const [opKeyIdMasked, setOpKeyIdMasked] = useState<string | null>(null);
  const [opHasSecret, setOpHasSecret] = useState(false);
  const [opHasWebhookSecret, setOpHasWebhookSecret] = useState(false);
  const [opWebhookUrl, setOpWebhookUrl] = useState('');
  const [opKeyIdInput, setOpKeyIdInput] = useState('');
  const [opKeySecretInput, setOpKeySecretInput] = useState('');
  const [opWebhookSecretInput, setOpWebhookSecretInput] = useState('');
  const [opStatus, setOpStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [opCopiedWebhook, setOpCopiedWebhook] = useState(false);
  const [allModules, setAllModules] = useState<
    Record<string, { key: string; name: string; description: string; is_core: boolean; dependencies: string[] }>
  >({});
  const [entitledModules, setEntitledModules] = useState<string[]>([]);
  const [activeModules, setActiveModules] = useState<string[]>([]);
  const [modulesSaving, setModulesSaving] = useState(false);

  const fetchModules = async () => {
    try {
      setModulesLoading(true);
      const res = await api.get('/settings/modules');
      setAllModules(res.data.all_modules || {});
      setEntitledModules(res.data.entitled_modules || []);
      setActiveModules(res.data.active_modules || []);
    } catch {
      // ignore
    } finally {
      setModulesLoading(false);
    }
  };

  const handleToggleModule = (key: string) => {
    if (activeModules.includes(key)) {
      setActiveModules(activeModules.filter((m) => m !== key));
    } else {
      setActiveModules([...activeModules, key]);
    }
  };

  const handleSaveModules = async () => {
    try {
      setModulesSaving(true);
      setToast(null);
      const res = await api.put('/settings/modules', { modules: activeModules });
      setToast(res.data.message || 'Feature modules updated successfully.');
      setActiveModules(res.data.active_modules);
      refreshMe();
    } catch (err) {
      setToast(errorMessage(err));
    } finally {
      setModulesSaving(false);
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await api.get<{
        gym: {
          name: string;
          legal_name?: string;
          email?: string;
          phone?: string;
          currency: string;
        };
        settings: Record<string, unknown>;
        branding: Record<string, unknown>;
      }>('/settings');

      const { gym, settings, branding } = res.data;
      setName(gym.name || '');
      setLegalName(gym.legal_name || '');
      setEmail(gym.email || '');
      setPhone(gym.phone || '');
      setCurrency(gym.currency || 'INR');
      setInvoicePrefix((settings?.invoice_prefix as string) || 'INV-');
      setGstEnabled(Boolean(settings?.gst_enabled));
      setGstin((settings?.gstin as string) || '');
      const savedRate = settings?.gst_rate ?? settings?.tax_rate;
      setTaxRate(savedRate !== undefined && savedRate !== null && savedRate !== '' ? String(savedRate) : '');
      setGstInclusive(settings?.gst_inclusive !== undefined ? Boolean(settings.gst_inclusive) : true);
      setSacCode((settings?.sac_code as string) || '');
      setUpiId((settings?.upi_id as string) || '');
      setUpiPayeeName((settings?.upi_payee_name as string) || '');
      setReceiptFooter((settings?.receipt_footer as string) || '');
      const savedReceiptLang = settings?.receipt_language;
      setReceiptLanguage(
        savedReceiptLang === 'en' || savedReceiptLang === 'hi' || savedReceiptLang === 'mr'
          ? savedReceiptLang
          : 'member'
      );
      setTagline((branding?.tagline as string) || '');
      setPrimaryColor((branding?.primary_color as string) || '#0f172a');
      setAccentColor((branding?.accent_color as string) || '#10b981');
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const fetchOnlinePayments = async () => {
    try {
      setOpLoading(true);
      const res = await api.get<{
        enabled: boolean;
        key_id_masked: string | null;
        has_secret: boolean;
        has_webhook_secret: boolean;
        webhook_url: string;
      }>('/settings/online-payments');
      setOpEnabled(Boolean(res.data.enabled));
      setOpKeyIdMasked(res.data.key_id_masked);
      setOpHasSecret(Boolean(res.data.has_secret));
      setOpHasWebhookSecret(Boolean(res.data.has_webhook_secret));
      setOpWebhookUrl(res.data.webhook_url || '');
    } catch {
      // ignore if user role cannot manage online payments
    } finally {
      setOpLoading(false);
    }
  };

  const handleSaveOnlinePayments = async () => {
    try {
      setOpSaving(true);
      setOpStatus(null);
      const res = await api.put<{
        message: string;
        enabled: boolean;
        key_id_masked: string | null;
        has_secret: boolean;
        has_webhook_secret: boolean;
        webhook_url: string;
      }>('/settings/online-payments', {
        razorpay_key_id: opKeyIdInput,
        razorpay_key_secret: opKeySecretInput,
        razorpay_webhook_secret: opWebhookSecretInput,
        online_payments_enabled: opEnabled,
      });

      setOpEnabled(Boolean(res.data.enabled));
      setOpKeyIdMasked(res.data.key_id_masked);
      setOpHasSecret(Boolean(res.data.has_secret));
      setOpHasWebhookSecret(Boolean(res.data.has_webhook_secret));
      setOpWebhookUrl(res.data.webhook_url || '');
      setOpKeyIdInput('');
      setOpKeySecretInput('');
      setOpWebhookSecretInput('');
      setOpStatus({
        ok: true,
        text: res.data.message || t('settings.online_payments_saved', 'Online payment settings saved.'),
      });
    } catch (err) {
      setOpStatus({ ok: false, text: errorMessage(err) });
    } finally {
      setOpSaving(false);
    }
  };

  const handleTestOnlinePayments = async () => {
    try {
      setOpTesting(true);
      setOpStatus(null);
      const res = await api.post<{ ok: boolean; message: string }>('/settings/online-payments/test');
      setOpStatus({ ok: Boolean(res.data.ok), text: res.data.message });
    } catch (err) {
      setOpStatus({ ok: false, text: errorMessage(err) });
    } finally {
      setOpTesting(false);
    }
  };

  const handleCopyWebhook = async () => {
    if (!opWebhookUrl) return;
    try {
      await navigator.clipboard?.writeText(opWebhookUrl);
      setOpCopiedWebhook(true);
      setTimeout(() => setOpCopiedWebhook(false), 2000);
    } catch {
      // ignore clipboard errors on restricted contexts
    }
  };

  useEffect(() => {
    fetchSettings();
    if (user?.role === 'gym_owner') {
      fetchModules();
      fetchOnlinePayments();
    }
  }, [user?.role]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      await api.put('/settings', {
        name,
        legal_name: legalName,
        email,
        phone,
        currency,
        settings: {
          invoice_prefix: invoicePrefix,
          gst_enabled: gstEnabled,
          gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
          gst_rate: taxRate !== '' ? parseFloat(taxRate) : null,
          tax_rate: gstEnabled && taxRate !== '' ? parseFloat(taxRate) : null,
          gst_inclusive: gstInclusive,
          sac_code: sacCode.trim() || null,
          upi_id: upiId.trim() || null,
          upi_payee_name: upiPayeeName.trim() || null,
          receipt_footer: receiptFooter.trim() || null,
          receipt_language: receiptLanguage,
        },
        branding: {
          tagline,
          primary_color: primaryColor,
          accent_color: accentColor,
        },
      });
      setToast('Gym settings and branding saved successfully.');
      refreshMe();
    } catch (err) {
      setToast(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        await api.post('/settings/logo', { image: base64 });
        setToast('Logo uploaded and PWA manifest refreshed!');
        refreshMe();
      } catch (err) {
        setToast(errorMessage(err));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>{t('settings.title', 'Gym Settings & Localization')}</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t('settings.subtitle', 'Gym branding, operating currency, tax/GST and user language preferences')}
        </p>
      </div>

      {toast && (
        <div className="p-3 bg-slate-100 dark:bg-slate-800 border border-emerald-500/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">✕</button>
        </div>
      )}

      {/* Language Preference Card */}
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t('settings.language_preference', 'Language Preference')}</span>
          </h3>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
            {SUPPORTED_LANGUAGES.find((l) => l.code === (user?.language || i18n.language?.slice(0, 2)))?.nativeName}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('settings.language_help', 'Select your preferred display language. Each staff member can have an independent preference.')}
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = (user?.language || i18n.language?.slice(0, 2)) === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code as SupportedLanguage)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-ak-ink text-ak-chalk border-ak-line shadow-[var(--ak-shadow-card)]'
                    : 'bg-slate-50 dark:bg-ak-surface text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-600 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{lang.nativeName}</span>
                <span className={`text-[10px] ${isSelected ? 'text-ak-chalk/80 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
                  ({lang.label})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Business Identity */}
        <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Business Entity & Contacts</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Brand Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Legal Registered Entity Name</label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Official Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Official Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* GST & Invoicing */}
        <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>{t('settings.gst_title', 'GST')}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t('settings.gst_help', 'Leave off if you are not GST registered.')}
              </p>
            </div>
            <label className="min-h-[44px] inline-flex items-center gap-2.5 cursor-pointer select-none px-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {gstEnabled ? t('common.on', 'On') : t('common.off', 'Off')}
              </span>
              <input
                type="checkbox"
                checked={gstEnabled}
                onChange={(e) => setGstEnabled(e.target.checked)}
                className="w-5 h-5 accent-emerald-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('settings.invoice_prefix', 'Invoice Prefix')}
              </label>
              <input
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="INV-"
                className="min-h-[44px] w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('settings.currency', 'Currency')}
              </label>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="min-h-[44px] w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {gstEnabled && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('settings.gstin', 'GSTIN')}
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="27ABCDE1234F1Z5"
                    className="min-h-[44px] w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('settings.gst_rate', 'GST Rate (%)')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    placeholder={t('settings.gst_rate_placeholder', 'Ask your CA')}
                    className="min-h-[44px] w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('settings.sac_code', 'SAC Code (Optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={sacCode}
                    onChange={(e) => setSacCode(e.target.value)}
                    placeholder="999723"
                    className="min-h-[44px] w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <label className="min-h-[44px] flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 px-3.5 py-2 cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('settings.gst_inclusive', 'Prices include GST')}
                </span>
                <input
                  type="checkbox"
                  checked={gstInclusive}
                  onChange={(e) => setGstInclusive(e.target.checked)}
                  className="w-5 h-5 accent-emerald-600 cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>

        {/* UPI and Receipts (Owner only) */}
        {user?.role === 'gym_owner' && (
          <div className="bg-ak-surface border border-ak-line rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-ak-ink flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-ak-red shrink-0" />
                  <span>{t('settings.upi_receipts_title')}</span>
                </h3>
                <p className="text-xs text-ak-muted mt-1">
                  {t('settings.upi_receipts_subtitle')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ak-ink-2 mb-1">
                    {t('settings.upi_id')}
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="mygym@okaxis"
                    className="min-h-[44px] w-full bg-ak-sunken border border-ak-line rounded-xl px-3 py-2 text-xs text-ak-ink font-mono focus:outline-none focus:border-ak-red"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ak-ink-2 mb-1">
                    {t('settings.upi_payee_name')}
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={upiPayeeName}
                    onChange={(e) => setUpiPayeeName(e.target.value)}
                    placeholder={name || 'Gym Name'}
                    className="min-h-[44px] w-full bg-ak-sunken border border-ak-line rounded-xl px-3 py-2 text-xs text-ak-ink focus:outline-none focus:border-ak-red"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ak-ink-2 mb-1">
                    {t('settings.receipt_footer')}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    placeholder={t('settings.receipt_footer_placeholder')}
                    className="min-h-[44px] w-full bg-ak-sunken border border-ak-line rounded-xl px-3 py-2 text-xs text-ak-ink focus:outline-none focus:border-ak-red"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ak-ink-2 mb-1">
                    {t('settings.receipt_language')}
                  </label>
                  <select
                    value={receiptLanguage}
                    onChange={(e) => setReceiptLanguage(e.target.value as 'member' | 'en' | 'hi' | 'mr')}
                    className="min-h-[44px] w-full bg-ak-sunken border border-ak-line rounded-xl px-3 py-2 text-xs text-ak-ink focus:outline-none focus:border-ak-red"
                  >
                    <option value="member">{t('settings.receipt_lang_member')}</option>
                    <option value="en">English</option>
                    <option value="hi">हिन्दी</option>
                    <option value="mr">मराठी</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center p-3.5 rounded-xl bg-ak-sunken border border-ak-line text-center gap-2">
                <span className="text-xs font-semibold text-ak-muted tabular-nums">
                  {t('settings.upi_qr_preview')}
                </span>
                {/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$/.test(upiId.trim()) ? (
                  <div className="p-2.5 bg-white rounded-xl border border-ak-line">
                    <QRCodeSVG
                      value={upiLink({
                        pa: upiId.trim(),
                        pn: upiPayeeName.trim() || name || 'Gym',
                        am: 1,
                        tn: 'Test Rs 1',
                      })}
                      size={112}
                      level="H"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-ak-muted py-6 max-w-[160px]">
                    {t('settings.upi_preview_empty')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Appearance & Global Brand Theme (Red & White / Red & Black) */}
        <div className="bg-ak-sunken dark:bg-ak-surface border border-ak-line dark:border-ak-line rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ak-ink dark:text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-ak-red dark:text-ak-red" />
              <span>Appearance & Global Brand Theme</span>
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-ak-red-solid/10 text-ak-red dark:text-ak-red border border-ak-red/20">
              Red & White / Red & Black
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white dark:bg-ak-surface border border-ak-line dark:border-ak-line">
            <div>
              <p className="text-xs font-bold text-ak-ink dark:text-white">Active Theme Mode</p>
              <p className="text-[11px] text-ak-muted dark:text-ak-muted mt-0.5">
                Switch between Red & White (Light Mode) and Red & Black (Dark Mode). Applied instantly across all modules.
              </p>
            </div>
            <ThemeSwitcher variant="pill" />
          </div>
        </div>

        {/* Dynamic Branding & Theme */}
        <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Independent Branding & PWA App Skin</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Brand Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Transform Your Strength"
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{accentColor}</span>
                </div>
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Primary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{primaryColor}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <label className="block text-xs font-bold text-slate-900 dark:text-white mb-0.5">Gym Logo & App Icon</label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Uploaded image is stored in database and served dynamically in the PWA manifest
              </p>
            </div>
            <label className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700">
              <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Upload New Logo</span>
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Module Configuration (Only for Gym Owner) */}
        {user?.role === 'gym_owner' && (
          <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                  <SlidersHorizontal className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gym Feature Modules & Navigation Customization
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Activate or deactivate modules to streamline staff navigation. Historical data is always preserved.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveModules}
                disabled={modulesSaving}
                className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-[var(--ak-shadow-card)] cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{modulesSaving ? 'Saving...' : 'Apply Module Changes'}</span>
              </button>
            </div>

            {modulesLoading ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">Loading module status...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {Object.values(allModules).map((mod) => {
                  const isCore = mod.is_core;
                  const isEntitled = entitledModules.includes(mod.key);
                  const isActive = activeModules.includes(mod.key);

                  return (
                    <div
                      key={mod.key}
                      className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                        isActive
                          ? 'bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none border-slate-300 dark:border-slate-700/80 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800/60 opacity-80'
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{mod.name}</span>
                          {isCore ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                              Core
                            </span>
                          ) : !isEntitled ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              Upgrade
                            </span>
                          ) : isActive ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              Active
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
                              Disabled
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {mod.description}
                        </p>
                        {!isEntitled && (
                          <Link
                            to="/billing"
                            className="inline-block text-[11px] text-amber-600 dark:text-amber-400 hover:text-amber-300 font-semibold underline mt-1"
                          >
                            Upgrade subscription to unlock →
                          </Link>
                        )}
                      </div>

                      <div className="shrink-0 pt-0.5">
                        {isCore ? (
                          <div
                            className="w-9 h-5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-end px-1 cursor-not-allowed"
                            title="Core module cannot be deactivated"
                          >
                            <div className="w-3.5 h-3.5 rounded-full bg-emerald-500" />
                          </div>
                        ) : !isEntitled ? (
                          <div
                            className="w-9 h-5 rounded-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center px-1 opacity-50 cursor-not-allowed"
                            title="Upgrade plan to activate"
                          >
                            <div className="w-3.5 h-3.5 rounded-full bg-slate-600" />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleModule(mod.key)}
                            className={`w-9 h-5 rounded-full transition-colors flex items-center px-1 cursor-pointer ${
                              isActive ? 'bg-ak-green justify-end' : 'bg-slate-100 dark:bg-slate-800 justify-start'
                            }`}
                          >
                            <div className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-[var(--ak-shadow-card)]"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t('common.saving', 'Saving...') : t('settings.save_config', 'Save Configuration')}</span>
          </button>
        </div>
      </form>

      {user?.role === 'gym_owner' && (
        <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{t('settings.online_payments_title', 'Online payments (Razorpay)')}</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {t(
                  'settings.online_payments_subtitle',
                  'Money from members and visitors goes directly to this Razorpay account.'
                )}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                opEnabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {opEnabled
                ? t('settings.online_pay_enabled', 'Enabled')
                : t('settings.online_pay_disabled', 'Disabled')}
            </span>
          </div>

          {!opLoading && (opKeyIdMasked || opHasSecret || opHasWebhookSecret) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
              {opKeyIdMasked && (
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  Key: {opKeyIdMasked}
                </span>
              )}
              {opHasSecret && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  {t('settings.secret_saved', 'Key secret saved')}
                </span>
              )}
              {opHasWebhookSecret && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  {t('settings.webhook_secret_saved', 'Webhook secret saved')}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('settings.razorpay_key_id', 'Razorpay Key ID')}
              </label>
              <input
                type="text"
                value={opKeyIdInput}
                onChange={(e) => setOpKeyIdInput(e.target.value)}
                placeholder={opKeyIdMasked || 'rzp_live_...'}
                autoComplete="off"
                className="w-full min-h-[44px] bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('settings.razorpay_key_secret', 'Razorpay Key Secret')}
              </label>
              <input
                type="password"
                value={opKeySecretInput}
                onChange={(e) => setOpKeySecretInput(e.target.value)}
                placeholder={
                  opHasSecret
                    ? t('settings.saved_leave_empty', 'Saved, leave empty to keep')
                    : t('settings.enter_key_secret', 'Enter Key Secret')
                }
                autoComplete="new-password"
                className="w-full min-h-[44px] bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('settings.razorpay_webhook_secret', 'Webhook Secret')}
              </label>
              <input
                type="password"
                value={opWebhookSecretInput}
                onChange={(e) => setOpWebhookSecretInput(e.target.value)}
                placeholder={
                  opHasWebhookSecret
                    ? t('settings.saved_leave_empty', 'Saved, leave empty to keep')
                    : t('settings.enter_webhook_secret', 'Enter Webhook Secret')
                }
                autoComplete="new-password"
                className="w-full min-h-[44px] bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                role="switch"
                aria-checked={opEnabled}
                onClick={() => setOpEnabled((prev) => !prev)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-ak-surface flex items-center justify-between gap-3 cursor-pointer"
              >
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 text-left">
                  {t('settings.enable_online_payments', 'Accept online payments')}
                </span>
                <span
                  className={`w-10 h-6 rounded-full transition-colors flex items-center px-1 shrink-0 ${
                    opEnabled ? 'bg-ak-green justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            </div>
          </div>

          {opWebhookUrl && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('settings.webhook_url', 'Razorpay Webhook URL')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={opWebhookUrl}
                  className="flex-1 min-w-0 min-h-[44px] bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-300"
                />
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {opCopiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {opCopiedWebhook
                      ? t('common.copied', 'Copied')
                      : t('common.copy', 'Copy')}
                  </span>
                </button>
              </div>
            </div>
          )}

          {opStatus && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                opStatus.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              {opStatus.text}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleTestOnlinePayments}
              disabled={opTesting || opSaving}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${opTesting ? 'animate-spin' : ''}`} />
              <span>
                {opTesting
                  ? t('settings.testing_connection', 'Testing...')
                  : t('settings.test_connection', 'Test connection')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSaveOnlinePayments}
              disabled={opSaving || opTesting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {opSaving
                  ? t('common.saving', 'Saving...')
                  : t('settings.save_razorpay_settings', 'Save payment settings')}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
