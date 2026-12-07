import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Building2,
  Dumbbell,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errorMessage, takeLogoutReason } from '../api/client';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { Button, Card, ListRow } from '../components/ui';

export const Login: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { login, registerGym } = useAuth();

  const [error, setError] = useState<string | null>(() => takeLogoutReason());
  const [roleChoice, setRoleChoice] = useState<'choose' | 'staff'>(() =>
    error ? 'staff' : 'choose'
  );
  const [tab, setTab] = useState<'login' | 'register'>('login');

  // Login form state (always empty by default)
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);

  // Register form state
  const [gymName, setGymName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [branchName, setBranchName] = useState('Main Branch');
  const [city, setCity] = useState('Mumbai');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(loginId, password, remember);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regPasswordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await registerGym({
        gym_name: gymName,
        owner_name: ownerName,
        email,
        phone,
        password: regPassword,
        password_confirmation: regPasswordConfirm,
        branch_name: branchName,
        city,
      });
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = import.meta.env.DEV
    ? (id: string, pass: string) => {
        setLoginId(id);
        setPassword(pass);
        setTab('login');
        setError(null);
      }
    : null;

  return (
    <div className="min-h-screen bg-ak-bg flex items-center justify-center p-4 transition-colors duration-200">
      <Card padding="lg" className="w-full max-w-md min-w-0 space-y-5">
        {/* Top Controls Bar: Language + Theme Toggle */}
        <div className="flex justify-between items-center pb-4 border-b border-ak-line">
          <LanguageSwitcher variant="pill" />
          <ThemeSwitcher variant="pill" />
        </div>

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-ak-red-solid text-white">
            <Dumbbell className="w-7 h-7" />
          </div>
          <h1 className="ak-h1 text-ak-ink">
            {t('common.app_title', 'Gym Business OS')}
          </h1>
          <p className="ak-small text-ak-ink-2">
            {t('auth.login_subtitle', 'Multi-tenant Gym Management & Growth Engine')}
          </p>
        </div>

        {roleChoice === 'choose' ? (
          <div className="space-y-3 pt-1">
            <p className="ak-small font-semibold text-ak-ink-2 text-center">
              {t('auth.who_are_you', 'Who is signing in?')}
            </p>
            <div className="rounded-2xl border border-ak-line overflow-hidden divide-y divide-ak-line">
              <ListRow
                leading={
                  <div className="w-10 h-10 rounded-xl bg-ak-red-tint text-ak-red flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                }
                title={t('auth.i_am_member', 'I am a member')}
                subtitle={t('auth.i_am_member_hint', 'Log in with mobile number & 4-digit PIN')}
                chevron
                onClick={() => navigate('/m/login')}
              />
              <ListRow
                leading={
                  <div className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-ink flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                }
                title={t('auth.i_work_at_gym', 'I work at the gym')}
                subtitle={t('auth.i_work_at_gym_hint', 'Owner, trainer & front-desk sign in')}
                chevron
                onClick={() => setRoleChoice('staff')}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setRoleChoice('choose');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 ak-small font-semibold text-ak-ink-2 hover:text-ak-ink cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('auth.back_to_choice', 'Change role')}
            </button>

            {/* Tab Switcher */}
            <div className="flex bg-ak-sunken p-1 rounded-xl border border-ak-line">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                  tab === 'login'
                    ? 'bg-ak-red-solid text-white'
                    : 'text-ak-ink-2 hover:text-ak-ink'
                }`}
              >
                {t('auth.sign_in', 'Sign In')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                  tab === 'register'
                    ? 'bg-ak-red-solid text-white'
                    : 'text-ak-ink-2 hover:text-ak-ink'
                }`}
              >
                {t('auth.register_gym', 'Register Gym')}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line text-[var(--ak-danger-pill-ink)] ak-small font-medium">
                {error}
              </div>
            )}

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                    {t('auth.login_label', 'Email or 10-Digit Mobile Number')}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-ak-muted absolute left-3 top-3.5" />
                    <input
                      type="text"
                      required
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder={t('auth.login_placeholder', 'owner@olympia.fit or 9820098200')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl pl-9 pr-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                    {t('auth.password', 'Password')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ak-muted absolute left-3 top-3.5" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('auth.password_placeholder', '••••••••')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl pl-9 pr-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red transition-colors"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between ak-small">
                  <label className="flex items-center gap-2 text-ak-ink-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="rounded border-ak-line accent-ak-red"
                    />
                    {t('auth.remember_me', 'Remember this device')}
                  </label>
                </div>

                <Button type="submit" size="lg" fullWidth loading={loading}>
                  {loading ? t('common.loading', 'Signing in...') : t('auth.sign_in', 'Sign In')}
                </Button>

                {import.meta.env.DEV && fillDemo && (
                  <div className="pt-4 border-t border-ak-line mt-4 space-y-2">
                    <p className="ak-small font-semibold text-ak-ink-2 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-ak-red" /> {t('ui.demo_quick_login', 'Demo Quick Login:')}
                    </p>
                    <div className="grid grid-cols-2 gap-2 ak-small">
                      <button
                        type="button"
                        onClick={() => fillDemo('owner@ironcore.in', 'password123')}
                        className="p-2.5 rounded-xl bg-ak-sunken hover:bg-ak-surface text-ak-ink text-left border border-ak-line transition-colors cursor-pointer min-w-0"
                      >
                        <span className="font-semibold text-ak-red block truncate">{t('ui.gym_owner', 'Gym Owner')}</span>
                        <span className="text-ak-muted block truncate">{t('ui.owner_ironcore_in', 'owner@ironcore.in')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fillDemo('manager@ironcore.in', 'password123')}
                        className="p-2.5 rounded-xl bg-ak-sunken hover:bg-ak-surface text-ak-ink text-left border border-ak-line transition-colors cursor-pointer min-w-0"
                      >
                        <span className="font-semibold text-ak-red block truncate">{t('ui.branch_manager', 'Branch Manager')}</span>
                        <span className="text-ak-muted block truncate">{t('ui.manager_ironcore_in', 'manager@ironcore.in')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fillDemo('reception@ironcore.in', 'password123')}
                        className="p-2.5 rounded-xl bg-ak-sunken hover:bg-ak-surface text-ak-ink text-left border border-ak-line transition-colors cursor-pointer min-w-0"
                      >
                        <span className="font-semibold text-ak-ink block truncate">{t('ui.front_desk', 'Front Desk')}</span>
                        <span className="text-ak-muted block truncate">{t('ui.reception_ironcore_in', 'reception@ironcore.in')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fillDemo('admin@gymbusinessos.com', 'password123')}
                        className="p-2.5 rounded-xl bg-ak-sunken hover:bg-ak-surface text-ak-ink text-left border border-ak-line transition-colors cursor-pointer min-w-0"
                      >
                        <span className="font-semibold text-ak-ink block truncate flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          {t('ui.super_admin', 'Super Admin')}
                        </span>
                        <span className="text-ak-muted block truncate">{t('ui.admin_gymbusinessos_com', 'admin@gymbusinessos.com')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                    {t('auth.gym_name', 'Gym / Brand Name')}
                  </label>
                  <div className="relative">
                    <Dumbbell className="w-4 h-4 text-ak-muted absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={gymName}
                      onChange={(e) => setGymName(e.target.value)}
                      placeholder={t('ui.e_g_spartan_strength_club', 'e.g. Spartan Strength Club')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl pl-9 pr-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                </div>

                <div>
                  <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                    {t('auth.owner_name', 'Owner Full Name')}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-ak-muted absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder={t('ui.e_g_vikram_malhotra', 'e.g. Vikram Malhotra')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl pl-9 pr-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('auth.email', 'Email Address')}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@gym.in"
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('auth.phone', 'Mobile Number')}
                    </label>
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9820011223"
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('members.assigned_branch', 'First Branch Name')}
                    </label>
                    <input
                      type="text"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder={t('ui.main_branch', 'Main Branch')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('auth.city', 'City')}
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder={t('ui.mumbai', 'Mumbai')}
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('auth.password', 'Password')}
                    </label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                  <div>
                    <label className="block ak-small font-semibold text-ak-ink-2 mb-1">
                      {t('auth.password', 'Confirm Password')}
                    </label>
                    <input
                      type="password"
                      required
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] bg-ak-surface border border-ak-line rounded-xl px-3 py-2 text-sm text-ak-ink placeholder:text-ak-muted focus:outline-none focus:border-ak-red"
                    />
                  </div>
                </div>

                <Button type="submit" size="lg" fullWidth loading={loading}>
                  {loading
                    ? t('common.loading', 'Creating Gym OS...')
                    : t('auth.create_account', 'Start 14-Day Free Trial')}
                </Button>
              </form>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};

export default Login;
