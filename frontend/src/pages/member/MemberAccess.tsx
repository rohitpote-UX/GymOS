import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Dumbbell, Phone, ShieldAlert } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { useAuth, type UserInfo } from '../../context/AuthContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import { Button, Card, Field, SkeletonCard } from '../../components/ui';

interface LinkDetails {
  gym_name: string;
  gym_phone?: string | null;
  first_name: string;
  needs_pin: boolean;
}

export const MemberAccess: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const [linkInfo, setLinkInfo] = useState<LinkDetails | null>(null);

  const [pin, setPin] = useState('');
  const [pinConfirmation, setPinConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) {
      setExpired(true);
      setLoading(false);
      return;
    }

    api
      .get<LinkDetails>(`/member-access/${encodeURIComponent(token)}`)
      .then(({ data }) => {
        if (!active) return;
        setLinkInfo(data);
        setExpired(false);
      })
      .catch(() => {
        if (!active) return;
        setExpired(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!/^\d{4,6}$/.test(pin)) {
      setError(t('auth.pin_rules_hint', 'Use 4 to 6 digits (avoid simple ones like 1234)'));
      return;
    }
    if (pin !== pinConfirmation) {
      setError(t('auth.pin_mismatch', 'PINs do not match'));
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { data } = await api.post<{ token: string; user: UserInfo }>(
        `/member-access/${encodeURIComponent(token)}`,
        { pin, pin_confirmation: pinConfirmation }
      );
      await loginWithToken(data.token, data.user, true);
      navigate('/portal', { replace: true });
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ak-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-end gap-2">
          <LanguageSwitcher variant="pill" />
          <ThemeSwitcher variant="pill" />
        </div>

        {loading ? (
          <SkeletonCard />
        ) : expired || !linkInfo ? (
          <Card padding="lg" className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-ak-danger-tint text-[var(--ak-danger-pill-ink)] mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="ak-h1 text-ak-ink">
              {t('auth.link_expired_title', 'This link has expired')}
            </h1>
            <p className="ak-body text-ak-ink-2">
              {t(
                'auth.link_expired_desc',
                'Ask your gym desk to send you a new link on WhatsApp.'
              )}
            </p>
            <Link to="/m/login" className="block">
              <Button variant="primary" size="lg" fullWidth>
                {t('auth.try_pin_login', 'Sign in with PIN instead')}
              </Button>
            </Link>
          </Card>
        ) : (
          <Card padding="lg" className="space-y-5">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-ak-red-solid text-white mx-auto">
                <Dumbbell className="w-6 h-6" />
              </div>
              <h1 className="ak-h1 text-ak-ink">
                {t('auth.welcome_member', {
                  name: linkInfo.first_name,
                  gym: linkInfo.gym_name,
                  defaultValue: `Namaste ${linkInfo.first_name}! Welcome to ${linkInfo.gym_name}`,
                })}
              </h1>
              <p className="ak-body text-ak-ink-2">
                {t('auth.set_your_pin', 'Set a 4-6 digit PIN to open your gym app anytime')}
              </p>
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field
                label={t('auth.enter_pin', '4-6 Digit PIN')}
                hint={t('auth.pin_rules_hint', 'Use 4 to 6 digits (avoid simple ones like 1234)')}
                type="password"
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                autoComplete="new-password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError(null);
                }}
                placeholder="••••"
                required
              />

              <Field
                label={t('auth.confirm_pin', 'Confirm PIN')}
                type="password"
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                autoComplete="new-password"
                value={pinConfirmation}
                onChange={(e) => {
                  setPinConfirmation(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError(null);
                }}
                placeholder="••••"
                required
              />

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={submitting}
                icon={<CheckCircle2 className="w-4 h-4" />}
                disabled={pin.length < 4 || pinConfirmation.length < 4}
              >
                {t('auth.save_and_open_app', 'Save PIN & Open App')}
              </Button>
            </form>

            {linkInfo.gym_phone && (
              <a
                href={`tel:${linkInfo.gym_phone}`}
                className="flex items-center justify-center gap-2 ak-small text-ak-muted hover:text-ak-ink pt-1"
              >
                <Phone className="w-4 h-4" />
                <span>{linkInfo.gym_phone}</span>
              </a>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};

export default MemberAccess;
