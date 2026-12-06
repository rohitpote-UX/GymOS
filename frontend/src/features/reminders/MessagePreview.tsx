import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RotateCcw, Save } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Card, ChoiceChips, SkeletonCard } from '../../components/ui';
import {
  findMissingVariables,
  renderSampleMessage,
  VARIABLE_CHIPS,
} from './messages';

export interface TemplateRow {
  id: number;
  template_name: string;
  category: string;
  language: 'en' | 'hi' | 'mr';
  body_text: string;
  variables?: string[];
}

interface Props {
  templates: TemplateRow[];
  loading: boolean;
  canManage: boolean;
  onRefresh: () => Promise<void>;
}

export const MessagePreview: React.FC<Props> = ({
  templates,
  loading,
  canManage,
  onRefresh,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const gymSettings = (user?.gym as { settings?: { upi_id?: string | null } } | undefined)?.settings;

  const [lang, setLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const visible = useMemo(
    () => templates.filter((row) => (row.language || 'en') === lang),
    [templates, lang]
  );

  const insertVar = (tpl: TemplateRow, v: string) => {
    const current = drafts[tpl.id] ?? tpl.body_text;
    setDrafts((prev) => ({ ...prev, [tpl.id]: `${current} {${v}}`.trim() }));
  };

  const handleSave = async (tpl: TemplateRow) => {
    const text = drafts[tpl.id] ?? tpl.body_text;
    setSavingId(tpl.id);
    try {
      await api.put(`/whatsapp/templates/${tpl.id}`, { body_text: text });
      toast.success(t('common.saved', 'Saved'));
      await onRefresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleReset = async (tpl: TemplateRow) => {
    setSavingId(tpl.id);
    try {
      const { data } = await api.post<{ template: TemplateRow }>(
        `/reminders/templates/${tpl.id}/reset`
      );
      setDrafts((prev) => ({ ...prev, [tpl.id]: data.template.body_text }));
      toast.success(t('common.saved', 'Saved'));
      await onRefresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  if (loading && templates.length === 0) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ChoiceChips
        value={lang}
        onChange={(v) => setLang(v)}
        options={[
          { value: 'en', label: 'English' },
          { value: 'hi', label: 'हिंदी' },
          { value: 'mr', label: 'मराठी' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visible.map((tpl) => {
          const text = drafts[tpl.id] ?? tpl.body_text;
          const missing = findMissingVariables(tpl.category, text);
          const preview = renderSampleMessage(
            text,
            user?.gym?.name || 'Gym',
            gymSettings?.upi_id,
            lang
          );
          const chips = tpl.variables && tpl.variables.length > 0 ? tpl.variables : VARIABLE_CHIPS;

          return (
            <Card key={tpl.id} variant="surface" padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="ak-body font-semibold text-ak-ink">
                  {t(`reminders.rule_${tpl.category}`, tpl.category.replace(/_/g, ' '))}
                </h3>
                <span className="font-mono ak-tiny text-ak-muted">{tpl.language}</span>
              </div>

              <textarea
                rows={3}
                disabled={!canManage}
                value={text}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [tpl.id]: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-ak-sunken border border-ak-line text-sm text-ak-ink focus:outline-none focus:border-ak-red"
              />

              {canManage && (
                <div className="flex flex-wrap gap-1.5">
                  {chips.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => insertVar(tpl, v)}
                      className="px-2.5 py-1 rounded-full bg-ak-sunken border border-ak-line hover:border-ak-line-strong ak-tiny font-mono text-ak-ink-2 cursor-pointer"
                    >
                      {'{' + v + '}'}
                    </button>
                  ))}
                </div>
              )}

              {missing.length > 0 && (
                <div className="p-2.5 rounded-xl bg-ak-amber-tint border border-ak-line ak-small text-[var(--ak-amber-pill-ink)] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {t('reminders.missing_var_warn', {
                      vars: missing.map((v) => `{${v}}`).join(', '),
                      defaultValue: `Missing needed variable(s): ${missing.join(', ')}`,
                    })}
                  </span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-ak-sunken border border-ak-line space-y-1">
                <span className="ak-tiny font-semibold text-ak-muted block">
                  {t('reminders.preview_sample', 'Preview with sample')}
                </span>
                <p className="ak-small text-ak-ink whitespace-pre-wrap break-words">{preview}</p>
              </div>

              {canManage && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={savingId === tpl.id}
                    onClick={() => handleReset(tpl)}
                    icon={<RotateCcw className="w-4 h-4" />}
                  >
                    {t('reminders.reset_default', 'Reset to default')}
                  </Button>
                  <Button
                    size="sm"
                    loading={savingId === tpl.id}
                    onClick={() => handleSave(tpl)}
                    icon={<Save className="w-4 h-4" />}
                  >
                    {t('common.save', 'Save')}
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default MessagePreview;
