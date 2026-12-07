import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useFirstRun } from './useFirstRun';
import { SampleBanner } from './SampleBanner';

/** Wraps the owner's home screen: sends a brand-new gym to setup, and shows the "remove sample data" strip. */
export function FirstRunGate({ children }: { children: ReactNode }) {
  const run = useFirstRun();
  if (run.needsSetup) return <Navigate to="/setup" replace />;
  return (
    <>
      {run.sampleBatchId && <SampleBanner batchId={run.sampleBatchId} onRemoved={run.refresh} />}
      {children}
    </>
  );
}
