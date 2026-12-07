import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { IconButton, PageHeader, SkeletonCard } from '../../components/ui';
import { AdvisorChat } from './AdvisorChat';
import { InsightCards, type AiInsightsData } from './InsightCards';

/** Business advisor: three quick facts on top, then ask questions about your own gym data. */
export default function AdvisorPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<AiInsightsData | null>(null);
  const [engine, setEngine] = useState('');
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLocked(null);
    try {
      const res = await api.get('/ai-advisor/insights');
      setData(res.data.insights || null);
      setEngine(res.data.ai_engine_status || '');
    } catch (err) {
      setData(null);
      const code = (err as { response?: { status?: number; data?: { error?: string } } }).response;
      if (code?.status === 403 && code.data?.error === 'module_upgrade_required') setLocked(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="w-full min-w-0 max-w-4xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('ai_advisor.title')}
        subtitle={engine ? `${t('ai_advisor.subtitle')} · ${engine}` : t('ai_advisor.subtitle')}
        action={
          <IconButton
            label={t('adv.refresh', 'Check again')}
            icon={<RefreshCw size={18} className={loading ? 'animate-spin' : ''} />}
            onClick={load}
          />
        }
      />
      {locked ? (
        <div className="ak-card p-4 space-y-2">
          <p className="ak-body text-ak-ink">{t('adv.locked', 'Your app plan does not include the advisor.')}</p>
          <p className="ak-small text-ak-muted">{locked}</p>
          <Link to="/billing" className="ak-small font-semibold text-ak-red underline">
            {t('set.subscription', 'App subscription')}
          </Link>
        </div>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        data && <InsightCards data={data} />
      )}
      {!locked && <AdvisorChat />}
    </div>
  );
}
