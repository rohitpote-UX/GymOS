import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { toast } from '../components/feedback/feedbackStore';
import {
  Button,
  Card,
  ChoiceChips,
  Field,
  ListRow,
  PageHeader,
  Sheet,
  SkeletonCard,
  StatusPill,
  Tabs,
  type StatusKind,
} from '../components/ui';
import { MessagePreview, type TemplateRow } from '../features/reminders/MessagePreview';
import { ReminderRules } from '../features/reminders/ReminderRules';
import { ReminderRun } from '../features/reminders/ReminderRun';

type PageTab = 'run' | 'rules' | 'messages' | 'history';

interface HistoryItem {
  id: number;
  member_name: string;
  rule_key: string;
  phone: string;
  message: string;
  channel: string;
  status: string;
  created_at: string;
}

const STATUS_KIND_MAP: Record<string, StatusKind> = {
  confirmed: 'paid',
  sent: 'paid',
  delivered: 'paid',
  read: 'paid',
  failed: 'expired',
  wrong_number: 'expired',
  opened: 'ending',
  later: 'due',
  queued: 'new',
  skipped: 'frozen',
};

export default function WhatsAppAutomation() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const focusMemberIdRaw = Number(searchParams.get('member_id') || 0);
  const focusMemberId = focusMemberIdRaw > 0 ? focusMemberIdRaw : null;

  const [activeTab, setActiveTab] = useState<PageTab>('run');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testCategory, setTestCategory] = useState('welcome');
  const [testLang, setTestLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [testName, setTestName] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const perms = user?.permissions || [];
  const canManage =
    user?.role === 'gym_owner' || user?.role === 'super_admin' || perms.includes('whatsapp.manage');

  const fetchTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const { data } = await api.get<{ templates: TemplateRow[] }>('/whatsapp/templates', {
        params: { language: 'all', scope: 'all' },
      });
      setTemplates(data.templates || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get<{ history?: { data?: HistoryItem[] } }>('/reminders/history');
      setHistory(data.history?.data || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'messages') fetchTemplates();
    if (activeTab === 'history') fetchHistory();
  }, [activeTab, fetchTemplates, fetchHistory]);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const { data } = await api.post<{ mode?: string; wa_url?: string }>('/whatsapp/send', {
        category: testCategory,
        language: testLang,
        recipient_name: testName.trim(),
        recipient_phone: testPhone.trim(),
        variables: { member_name: testName.trim(), member_code: 'AK-101', plan_name: 'Monthly', expiry_date: '2026-12-31' },
      });
      if (data.mode === 'link' && data.wa_url) {
        window.open(data.wa_url, '_blank', 'noopener,noreferrer');
      }
      setTestModalOpen(false);
      setTestName('');
      setTestPhone('');
      toast.success(t('common.saved', 'Saved'));
      if (activeTab === 'history') fetchHistory();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4">
      <PageHeader
        title={t('reminders.page_title', 'Reminders & WhatsApp')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setTestModalOpen(true)}
            icon={<Send className="w-4 h-4" />}
          >
            {t('reminders.send_test', 'Send Test Message')}
          </Button>
        }
      />

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { value: 'run', label: t('reminders.tab_run', 'Run') },
          { value: 'rules', label: t('reminders.tab_rules', 'Rules') },
          { value: 'messages', label: t('reminders.tab_messages', 'Messages') },
          { value: 'history', label: t('reminders.tab_history', 'History') },
        ]}
      />

      {activeTab === 'run' && <ReminderRun focusMemberId={focusMemberId} />}
      {activeTab === 'rules' && <ReminderRules canManage={canManage} />}
      {activeTab === 'messages' && (
        <MessagePreview
          templates={templates}
          loading={loadingTemplates}
          canManage={canManage}
          onRefresh={fetchTemplates}
        />
      )}

      {activeTab === 'history' && (
        <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
          {loadingHistory ? (
            <div className="p-4">
              <SkeletonCard />
            </div>
          ) : history.length === 0 ? (
            <div className="p-6 text-center ak-small text-ak-muted">{t('ui.no_reminders_sent_yet', 'No reminders sent yet.')}</div>
          ) : (
            history.map((item) => (
              <ListRow
                key={item.id}
                title={item.member_name}
                subtitle={t(`reminders.rule_${item.rule_key}`, item.rule_key.replace(/_/g, ' '))}
                meta={<span className="truncate block max-w-md">{item.message}</span>}
                trailing={
                  <StatusPill
                    status={STATUS_KIND_MAP[item.status] || 'frozen'}
                    label={item.status.replace(/_/g, ' ')}
                  />
                }
              />
            ))
          )}
        </Card>
      )}

      <Sheet
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={t('reminders.send_test', 'Send Test Message')}
      >
        <form onSubmit={handleSendTest} className="space-y-4">
          <div className="space-y-1.5">
            <label className="ak-small font-semibold text-ak-ink-2 block">{t('ui.category', 'Category')}</label>
            <select
              value={testCategory}
              onChange={(e) => setTestCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-ak-surface border border-ak-line text-sm text-ak-ink"
            >
              <option value="welcome">{t('ui.welcome', 'Welcome')}</option>
              <option value="payment_receipt">{t('ui.payment_receipt', 'Payment Receipt')}</option>
              <option value="renewal_reminder">{t('ui.renewal_reminder', 'Renewal Reminder')}</option>
              <option value="payment_due">{t('ui.payment_due', 'Payment Due')}</option>
            </select>
          </div>

          <ChoiceChips
            value={testLang}
            onChange={(v) => setTestLang(v)}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'हिंदी' },
              { value: 'mr', label: 'मराठी' },
            ]}
          />

          <Field
            label={t('ui.recipient_name', 'Recipient Name')}
            required
            value={testName}
            onChange={(e) => setTestName(e.target.value)}
            placeholder={t('ui.rahul', 'Rahul')}
          />
          <Field
            label={t('ui.mobile_number', 'Mobile Number')}
            type="tel"
            inputMode="numeric"
            required
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="9820012345"
          />

          <Button type="submit" fullWidth size="lg" loading={sendingTest}>
            {t('reminders.send_test', 'Send Test Message')}
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
