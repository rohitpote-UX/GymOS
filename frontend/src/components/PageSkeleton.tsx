import React from 'react';

export const PageSkeleton: React.FC = () => (
  <div
    className="w-full p-4 sm:p-6 max-w-7xl mx-auto space-y-4 animate-pulse"
    role="status"
    aria-live="polite"
    aria-label="Loading screen"
  >
    <div className="h-7 w-48 rounded-lg bg-slate-200 dark:bg-neutral-800" />
    <div className="h-4 w-72 max-w-full rounded bg-slate-200/80 dark:bg-neutral-800/70" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
      <div className="h-24 rounded-2xl bg-slate-200/80 dark:bg-neutral-800/70" />
      <div className="h-24 rounded-2xl bg-slate-200/80 dark:bg-neutral-800/70" />
      <div className="h-24 rounded-2xl bg-slate-200/80 dark:bg-neutral-800/70" />
      <div className="h-24 rounded-2xl bg-slate-200/80 dark:bg-neutral-800/70" />
    </div>
    <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-neutral-800/60" />
  </div>
);

export default PageSkeleton;
