import { useCallback, useEffect, useState } from "react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";

export interface FirstRunState {
  loading: boolean;
  /** Owner of a gym with no members that has not finished (or skipped) setup. */
  needsSetup: boolean;
  /** Live practice-data batch, if the owner added sample members. */
  sampleBatchId: number | null;
  refresh: () => void;
}

const SKIP_KEY = "gym_setup_seen";
/** Set once we know this gym is past setup, so the home screen never waits on the check again. */
const okKey = (gymId: number | null | undefined) =>
  `gym_setup_ok_${gymId ?? 0}`;
export const isKnownSetUp = (gymId: number | null | undefined) =>
  localStorage.getItem(okKey(gymId)) === "1";

/** Decide whether to show the 3-screen first-run setup. Only the gym owner sees it. */
export function useFirstRun(): FirstRunState {
  const { user } = useAuth();
  const isOwner = user?.role === "gym_owner";
  const gymId = user?.gym?.id;
  const [state, setState] = useState({
    loading: isOwner,
    needsSetup: false,
    sampleBatchId: null as number | null,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isOwner) return;
    let alive = true;
    (async () => {
      try {
        const [settingsRes, membersRes] = await Promise.all([
          api.get("/settings"),
          api.get("/members", { params: { per_page: 1 } }),
        ]);
        const settings = settingsRes.data?.settings ?? {};
        const total = Number(
          membersRes.data?.total ?? membersRes.data?.meta?.total ?? 0,
        );
        const seen =
          settings.setup_done === true ||
          sessionStorage.getItem(SKIP_KEY) === "1";
        if (settings.setup_done === true || total > 0)
          localStorage.setItem(okKey(gymId), "1");
        if (alive)
          setState({
            loading: false,
            needsSetup: !seen && total === 0,
            sampleBatchId: Number(settings.sample_batch_id) || null,
          });
      } catch {
        if (alive)
          setState({ loading: false, needsSetup: false, sampleBatchId: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, [isOwner, gymId, tick]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, refresh };
}

/** Remember for this browser session that setup was shown, so "Later" never traps the owner. */
export const markSetupSeen = () => sessionStorage.setItem(SKIP_KEY, "1");
