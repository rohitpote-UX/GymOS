import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import api from '../../api/client';
import { IconButton, PageHeader, SkeletonCard } from '../../components/ui';
import { AdvisorChat } from './AdvisorChat';
import { InsightCards, type AiInsightsData } from './InsightCards';

/** Business advisor: three quick facts on top, then ask questions about your own gym data. */
export default function AdvisorPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<AiInsightsData | null>(null);
  const [engine, setEngine] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/ai-advisor/insights');
      setData(res.data.insights || null);
      setEngine(res.data.ai_engine_status || '');
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-10">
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
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        data && <InsightCards data={data} />
      )}
      <AdvisorChat />
    </div>
  );
}
