import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { SkeletonCard, Tabs } from '../../components/ui';
import { LegacyReportBody } from './AllReportsPanels';

type ReportTab =
  | 'daily'
  | 'monthly'
  | 'memberships'
  | 'attendance'
  | 'dues'
  | 'aging'
  | 'discounts'
  | 'reconciliation'
  | 'branches'
  | 'export';

const TAB_ENDPOINTS: Record<Exclude<ReportTab, 'export'>, string> = {
  daily: '/reports/daily',
  monthly: '/reports/monthly',
  memberships: '/reports/memberships',
  attendance: '/reports/attendance',
  dues: '/reports/dues',
  aging: '/reports/aging',
  discounts: '/reports/discounts',
  reconciliation: '/reports/sales-vs-collections',
  branches: '/reports/branch-revenue',
};

export const AllReports: React.FC<{ branchId?: number | null }> = ({ branchId }) => {
  const { i18n } = useTranslation();
  const [tab, setTab] = useState<ReportTab>('daily');
  const [cache, setCache] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);

  const loadTab = useCallback(
    async (target: ReportTab) => {
      if (target === 'export') return;
      try {
        setLoading(true);
        const params = target !== 'branches' && branchId ? { branch_id: branchId } : undefined;
        const res = await api.get(TAB_ENDPOINTS[target], { params });
        setCache((prev) => ({ ...prev, [target]: res.data }));
      } catch (err) {
        toast.error(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [branchId]
  );

  useEffect(() => {
    setCache({});
  }, [branchId]);

  useEffect(() => {
    if (tab !== 'export' && !cache[tab]) {
      loadTab(tab);
    }
  }, [tab, cache, loadTab]);

  const handleExport = (type: string) => {
    const params = new URLSearchParams();
    if (branchId) params.set('branch_id', String(branchId));
    params.set('lang', i18n.language || 'en');
    api
      .get(`/reports/export/${type}?${params.toString()}`, { responseType: 'blob' })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.download = `gym_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      })
      .catch((err) => toast.error(errorMessage(err)));
  };

  return (
    <div className="space-y-4">
      <Tabs
        value={tab}
        onChange={(v) => setTab(v as ReportTab)}
        items={[
          { value: 'daily', label: 'Daily' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'memberships', label: 'Memberships' },
          { value: 'attendance', label: 'Attendance' },
          { value: 'dues', label: 'Dues' },
          { value: 'aging', label: 'Aging' },
          { value: 'discounts', label: 'Discounts' },
          { value: 'reconciliation', label: 'Sales vs Cash' },
          { value: 'branches', label: 'Branches' },
          { value: 'export', label: 'CSV' },
        ]}
      />

      {loading && tab !== 'export' && !cache[tab] ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <LegacyReportBody tab={tab} data={cache[tab]} onExport={handleExport} />
      )}
    </div>
  );
};

export default AllReports;
