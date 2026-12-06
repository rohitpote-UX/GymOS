import { useEffect, useState } from 'react';
import api from '../../api/client';

const REFRESH_MS = 50_000; // token lives 60 s on the server

/**
 * Rotating member pass: a signed token that changes every ~50 s, so a screenshot stops working.
 * Pauses while the app is hidden. Offline, it falls back to the plain member code
 * (the desk then sees a "check the photo" hint).
 */
export function useMemberPass(memberId: number | null | undefined, memberCode: string | null | undefined) {
  const [token, setToken] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!memberId) return undefined;
    let timer: number | null = null;
    let cancelled = false;

    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await api.get<{ token: string }>('/member-portal/pass', { params: { member_id: memberId } });
        if (!cancelled) {
          setToken(res.data.token);
          setOffline(false);
        }
      } catch {
        if (!cancelled) setOffline(true);
      }
    };

    const schedule = () => {
      if (timer) window.clearInterval(timer);
      timer = window.setInterval(load, REFRESH_MS);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        load();
        schedule();
      } else if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    load();
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [memberId]);

  const value = !offline && token ? token : memberCode ? `MEM:${memberCode}` : 'GYM-MEMBER';
  return { value, offline: offline || !token };
}
