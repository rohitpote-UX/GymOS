import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, ShieldCheck } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Card, Field, SkeletonCard } from '../../components/ui';
import { ALL_REMINDER_RULE_KEYS } from './messages';

interface RuleRow {
  rule_key: string;
  enabled: boolean;
  days: number[];
  quiet_start?: string;
  quiet_end?: string;
}

interface ApiSettingsState {
  enabled: boolean;
  phone_number_id: string;
  has_token: boolean;
  template_names: Record<string, string>;
}

interface Props {
  canManage: boolean;
}

export const ReminderRules: React.FC<Props> = ({ canManage }) => {
  const { t } = useTranslation();

  const [rules, setRules] = useState<RuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [apiCfg, setApiCfg] = useState<ApiSettingsState | null>(null);
  const [newToken, setNewToken] = useState('');
  const [savingApi, setSavingApi] = useState(false);

  useEffect(() => {
    let active = true;
    const reqs: Array<Promise<unknown>> = [
      api.get<{ rules: RuleRow[] }>('/reminders/rules').then(({ data }) => {
        if (active) setRules(data.rules || []);
      }),
    ];
    if (canManage) {
      reqs.push(
        api
          .get<ApiSettingsState>('/reminders/api-settings')
          .then(({ data }) => {
            if (active) setApiCfg(data);
          })
          .catch(() => {})
      );
    }

    Promise.all(reqs)
      .catch((err) => toast.error(errorMessage(err)))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManage]);

  const toggleRule = (ruleKey: string) => {
    setRules((prev) =>
      prev.map((r) => (r.rule_key === ruleKey ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleSaveRules = async () => {
    setSaving(true);
    try {
      const { data } = await api.put<{ rules: RuleRow[] }>('/reminders/rules', {
        rules,
        quiet_start: '09:00',
        quiet_end: '20:00',
      });
      setRules(data.rules || rules);
      toast.success(t('common.saved', 'Saved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiCfg) return;
    setSavingApi(true);
    try {
      const { data } = await api.put<ApiSettingsState>('/reminders/api-settings', {
        enabled: apiCfg.enabled,
        phone_number_id: apiCfg.phone_number_id,
        access_token: newToken.trim() || undefined,
        template_names: apiCfg.template_names,
      });
      setApiCfg(data);
      setNewToken('');
      toast.success(t('common.saved', 'Saved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingApi(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card variant="surface" padding="md" className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 ak-small text-ak-muted">
            <Clock className="w-4 h-4 shrink-0" />
            <span>{t('reminders.quiet_hours_note', 'Messages go between 9 am and 8 pm')}</span>
          </div>
          {canManage && (
            <Button
              size="sm"
              loading={saving}
              onClick={handleSaveRules}
              icon={<Check className="w-4 h-4" />}
            >
              {t('reminders.save_rules', 'Save Rules')}
            </Button>
          )}
        </div>

        <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
          {rules.map((r) => (
            <label
              key={r.rule_key}
              className="w-full min-h-[56px] px-4 py-3 bg-ak-surface flex items-center justify-between gap-3 cursor-pointer hover:bg-ak-sunken transition-colors"
            >
              <span className="ak-body font-semibold text-ak-ink">
                {t(`reminders.rule_${r.rule_key}`, r.rule_key)}
              </span>
              <input
                type="checkbox"
                checked={r.enabled}
                disabled={!canManage}
                onChange={() => toggleRule(r.rule_key)}
                className="w-5 h-5 accent-ak-red cursor-pointer"
              />
            </label>
          ))}
        </div>
      </Card>

      {canManage && apiCfg && (
        <Card variant="surface" padding="md" className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-ak-ink-2" />
            <h3 className="ak-h2 text-ak-ink">
              {t('reminders.api_section_title', 'WhatsApp Business API (Optional)')}
            </h3>
          </div>

          <form onSubmit={handleSaveApi} className="space-y-4">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-ak-sunken border border-ak-line cursor-pointer">
              <span className="ak-body font-semibold text-ak-ink">
                {t('reminders.use_api_switch', 'Use WhatsApp Business API')}
              </span>
              <input
                type="checkbox"
                checked={apiCfg.enabled}
                onChange={(e) => setApiCfg({ ...apiCfg, enabled: e.target.checked })}
                className="w-5 h-5 accent-ak-red cursor-pointer"
              />
            </label>

            {apiCfg.enabled && (
              <div className="space-y-3">
                <Field
                  label={t('reminders.phone_number_id', 'Phone Number ID')}
                  value={apiCfg.phone_number_id}
                  onChange={(e) => setApiCfg({ ...apiCfg, phone_number_id: e.target.value })}
                  placeholder="123456789012345"
                />
                <Field
                  label={t('reminders.access_token', 'Permanent Access Token')}
                  type="password"
                  value={newToken}
                  onChange={(e) => setNewToken(e.target.value)}
                  hint={
                    apiCfg.has_token
                      ? t('reminders.token_saved_hint', 'Token saved securely (leave blank to keep)')
                      : undefined
                  }
                  placeholder="EAAG..."
                />

                <div className="space-y-2 pt-2">
                  {ALL_REMINDER_RULE_KEYS.map((key) => (
                    <Field
                      key={key}
                      label={t(`reminders.rule_${key}`, key)}
                      value={apiCfg.template_names[key] || ''}
                      onChange={(e) =>
                        setApiCfg({
                          ...apiCfg,
                          template_names: { ...apiCfg.template_names, [key]: e.target.value },
                        })
                      }
                      placeholder={`gym_${key}`}
                    />
                  ))}
                </div>
              </div>
            )}

            <Button type="submit" variant="primary" loading={savingApi}>
              {t('common.save', 'Save')}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
};

export default ReminderRules;
