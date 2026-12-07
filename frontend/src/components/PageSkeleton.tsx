import React from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton, SkeletonCard } from './ui/Skeleton';

export const PageSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
  <div
    className="w-full p-4 sm:p-6 max-w-7xl mx-auto space-y-4"
    role="status"
    aria-live="polite"
    aria-label={t('ui.loading')}
  >
    <Skeleton className="h-7 w-48" />
    <Skeleton className="h-4 w-72 max-w-full" rounded="sm" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </div>
    <Skeleton className="h-64 w-full" rounded="lg" />
  </div>
);
};

export default PageSkeleton;
