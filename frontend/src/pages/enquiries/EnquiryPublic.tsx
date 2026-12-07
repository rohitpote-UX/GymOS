import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { Button, ChoiceChips, EmptyState, Field, SkeletonCard, SuccessTick } from '../../components/ui';
import { setAppLanguage } from '../../i18n';
import { money } from '../../lib/formatters';

interface Info {
  gym: { name: string; logo_url?: string | null };
  branch: { name: string; city?: string | null };
  plans: Array<{ id: number; name: string; duration_days: number; price: number }>;
}

type Goal = 'weight_loss' | 'muscle_gain' | 'general_fitness' | 'personal_training';
type Time = 'morning' | 'afternoon' | 'evening';

/** Public page from the gym's QR poster: name + phone, nothing else required. */
export default function EnquiryPublic() {
  const { t, i18n } = useTranslation();
  const { gymSlug = '', branchCode = '' } = useParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [goal, setGoal] = useState<Goal>('general_fitness');
  const [time, setTime] = useState<Time>('evening');
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api
      .get<Info>(`/enquiry/${encodeURIComponent(gymSlug)}/${encodeURIComponent(branchCode)}`)
      .then((res) => setInfo(res.data))
      .catch(() => setFailed(true));
  }, [gymSlug, branchCode]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/enquiry/${encodeURIComponent(gymSlug)}/${encodeURIComponent(branchCode)}`, {
        name: name.trim(),
        phone,
        fitness_goal: goal,
        preferred_time: time,
        website: trap,
      });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const lang = i18n.language;
  const tenDigits = phone.replace(/\D/g, '').slice(-10);

  return (
    <div className="min-h-screen bg-ak-chalk text-ak-ink">
      <div className="w-full max-w-md mx-auto px-4 py-6 space-y-5">
        <div className="flex justify-end gap-1">
          {(['en', 'hi', 'mr'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setAppLanguage(l)}
              className={`min-h-9 px-3 rounded-full ak-small font-semibold cursor-pointer ${lang === l ? 'bg-ak-ink text-ak-chalk' : 'text-ak-ink-2'}`}
            >
              {l === 'en' ? 'English' : l === 'hi' ? 'हिंदी' : 'मराठी'}
            </button>
          ))}
        </div>

        {failed ? (
          <EmptyState title={t('enq_pub.bad_link', 'This link does not work. Please ask the gym.')} />
        ) : !info ? (
          <SkeletonCard />
        ) : done ? (
          <SuccessTick
            title={t('enq_pub.thanks', 'Thank you!')}
            subtitle={t('enq_pub.will_call', '{{gym}} will call you soon.', { gym: info.gym.name })}
          />
        ) : (
          <>
            <div className="text-center space-y-1">
              {info.gym.logo_url && <img src={info.gym.logo_url} alt="" className="w-16 h-16 mx-auto rounded-2xl object-cover" />}
              <h1 className="text-2xl font-bold text-ak-ink">{info.gym.name}</h1>
              <p className="ak-small text-ak-muted">{[info.branch.name, info.branch.city].filter(Boolean).join(', ')}</p>
            </div>

            <div className="ak-card p-4 space-y-4">
              <p className="ak-body font-semibold text-ak-ink">{t('enq_pub.ask', 'Want to join? Leave your number, we will call you.')}</p>
              <Field label={t('enq.name', 'Name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <Field
                label={t('enq.phone', 'Mobile number')}
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, '').slice(0, 13))}
              />
              <div className="space-y-1.5">
                <p className="ak-small font-semibold text-ak-ink-2">{t('enq.goal', 'Goal')}</p>
                <ChoiceChips
                  label={t('enq.goal', 'Goal')}
                  value={goal}
                  onChange={setGoal}
                  options={(['weight_loss', 'muscle_gain', 'general_fitness', 'personal_training'] as Goal[]).map((g) => ({
                    value: g,
                    label: t(`enq.goal_${g}`),
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <p className="ak-small font-semibold text-ak-ink-2">{t('enq_pub.best_time', 'Best time to call')}</p>
                <ChoiceChips
                  label={t('enq_pub.best_time', 'Best time to call')}
                  value={time}
                  onChange={setTime}
                  options={(['morning', 'afternoon', 'evening'] as Time[]).map((x) => ({ value: x, label: t(`enq_pub.time_${x}`) }))}
                />
              </div>
              {/* Hidden from people; bots fill it and get refused. */}
              <input
                tabIndex={-1}
                aria-hidden="true"
                autoComplete="off"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
                className="hidden"
                name="website"
              />
              {error && (
                <p role="alert" className="ak-small text-ak-danger">
                  {error}
                </p>
              )}
              <Button
                size="lg"
                fullWidth
                loading={busy}
                disabled={name.trim().length < 2 || !/^[6-9]\d{9}$/.test(tenDigits)}
                onClick={submit}
              >
                {t('enq_pub.send', 'Send')}
              </Button>
            </div>

            {info.plans.length > 0 && (
              <div className="space-y-2">
                <p className="ak-small font-semibold text-ak-ink-2">{t('enq_pub.plans', 'Plans')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {info.plans.map((p) => (
                    <div key={p.id} className="ak-card p-3">
                      <p className="ak-small font-semibold text-ak-ink truncate">{p.name}</p>
                      <p className="ak-body font-bold text-ak-ink">{money(p.price, lang)}</p>
                      <p className="ak-tiny text-ak-muted">{t('enq_pub.days', '{{count}} days', { count: p.duration_days })}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
