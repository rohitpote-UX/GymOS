import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { PageSkeleton } from "../../components/PageSkeleton";
import { isKnownSetUp, useFirstRun } from "./useFirstRun";
import { SampleBanner } from "./SampleBanner";

/** Wraps the owner's home screen: sends a brand-new gym to setup, and shows the "remove sample data" strip. */
export function FirstRunGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const run = useFirstRun();
  // A brand-new gym goes straight to setup; wait for the check instead of flashing the home screen.
  if (run.loading && !isKnownSetUp(user?.gym?.id)) return <PageSkeleton />;
  if (run.needsSetup) return <Navigate to="/setup" replace />;
  return (
    <>
      {run.sampleBatchId && (
        <SampleBanner batchId={run.sampleBatchId} onRemoved={run.refresh} />
      )}
      {children}
    </>
  );
}
