import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Delete, Dumbbell, Phone, ShieldAlert } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { useAuth, type UserInfo } from '../../context/AuthContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import { Button, Card, Field, ListRow } from '../../components/ui';

interface ProfileChoice {
  choice_id: string;
  gym_name: string;
  first_name: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export const MemberLogin: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();

  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [choices, setChoices] = useState<ProfileChoice[] | null>(null);

  const pressDigit = (d: string) => {
    setError(null);
    if (d === 'del') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (!d) return;
    setPin((prev) => (prev.length >= 6 ? prev : prev + d));
  };

  const submitLogin = async (choiceId?: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10 || pin.length < 4) {
      setError(t('auth.pin_rules_hint', 'Enter a 10-digit mobile number and 4 to 6 digit PIN'));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { data } = await api.post<{
        token?: string;
        user?: UserInfo;
        choose?: ProfileChoice[];
      }>('/member-login', {
        phone: cleanPhone,
        pin,
        ...(choiceId ? { choice_id: choiceId } : {}),
      });

      if (data.choose && data.choose.length > 0) {
        setChoices(data.choose);
        return;
      }

      if (data.token && data.user) {
        await loginWithToken(data.token, data.user, true);
        navigate('/portal', { replace: true });
      }
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLogin();
  };

  return (
    <div className="min-h-screen bg-ak-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 ak-small font-semibold text-ak-ink-2 hover:text-ak-ink py-2"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('auth.back_to_choice', 'Change role')}
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher variant="pill" />
            <ThemeSwitcher variant="pill" />
          </div>
        </div>

        <Card padding="lg" className="space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-ak-red-solid text-white mx-auto">
              <Dumbbell className="w-6 h-6" />
            </div>
            <h1 className="ak-h1 text-ak-ink">
              {t('auth.member_login_title', 'Member Login')}
            </h1>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line text-[var(--ak-danger-pill-ink)] ak-small flex items-start gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {choices ? (
            <div className="space-y-3">
              <p className="ak-body font-semibold text-ak-ink">
                {t('auth.choose_gym_profile', 'Choose your gym profile')}
              </p>
              <div className="rounded-2xl border border-ak-line overflow-hidden divide-y divide-ak-line">
                {choices.map((item) => (
                  <ListRow
                    key={item.choice_id}
                    title={item.gym_name}
                    subtitle={item.first_name}
                    chevron
                    disabled={loading}
                    onClick={() => submitLogin(item.choice_id)}
                  />
                ))}
              </div>
              <Button
                variant="ghost"
                fullWidth
                onClick={() => {
                  setChoices(null);
                  setPin('');
                }}
              >
                {t('common.back', 'Back')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <Field
                label={t('auth.enter_mobile', 'Mobile Number')}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={13}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                placeholder="9820011223"
                prefix={<Phone className="w-4 h-4 text-ak-muted" />}
                required
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="ak-small font-semibold text-ak-ink-2">
                    {t('auth.enter_pin', '4-6 Digit PIN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowForgotHint((v) => !v)}
                    className="ak-small font-semibold text-ak-red hover:underline cursor-pointer"
                  >
                    {t('auth.forgot_pin', 'Forgot PIN?')}
                  </button>
                </div>

                {showForgotHint && (
                  <div className="p-3 rounded-xl bg-ak-sunken border border-ak-line ak-small text-ak-ink-2">
                    {t(
                      'auth.forgot_pin_hint',
                      'Ask your gym front desk to send a fresh WhatsApp link.'
                    )}
                  </div>
                )}

                <div
                  className="flex items-center justify-center gap-3 min-h-[52px] rounded-xl bg-ak-sunken border border-ak-line px-4"
                  aria-label={t('auth.enter_pin', '4-6 Digit PIN')}
                >
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const filled = idx < pin.length;
                    const visibleSlot = idx < 4 || filled;
                    if (!visibleSlot) return null;
                    return (
                      <span
                        key={idx}
                        className={[
                          'w-3.5 h-3.5 rounded-full transition-colors',
                          filled ? 'bg-ak-red-solid' : 'bg-ak-line',
                        ].join(' ')}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  {KEYS.map((key, idx) =>
                    key === '' ? (
                      <div key={idx} />
                    ) : (
                      <button
                        key={key}
                        type="button"
                        onClick={() => pressDigit(key)}
                        aria-label={key === 'del' ? 'Backspace' : key}
                        className="min-h-[52px] rounded-xl bg-ak-surface border border-ak-line hover:bg-ak-sunken active:scale-[0.98] text-ak-ink text-xl font-bold tabular-nums flex items-center justify-center cursor-pointer transition-all"
                      >
                        {key === 'del' ? <Delete className="w-5 h-5" /> : key}
                      </button>
                    )
                  )}
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={loading}
                disabled={phone.replace(/\D/g, '').length < 10 || pin.length < 4}
              >
                {t('auth.sign_in_pin', 'Sign In')}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};

export default MemberLogin;
