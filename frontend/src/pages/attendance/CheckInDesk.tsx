import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanLine, Volume2, VolumeX } from 'lucide-react';
import api from '../../api/client';
import { Button, IconButton, ListRow, SearchBox, Sheet, StatTile, StatusPill } from '../../components/ui';
import { toast } from '../../components/feedback/feedbackStore';
import { CameraScanner } from '../../features/scanner/CameraScanner';
import { formatNumber } from '../../lib/formatters';
import { CheckInResult } from './CheckInResult';
import { TodayLog } from './TodayLog';
import { useCheckIn, type CheckInOutcome, type DeskResult, type SearchMember } from './hooks/useCheckIn';

const SOUND_KEY = 'checkin_sound';

function beep(ok: boolean) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.3));
    osc.onended = () => void ctx.close();
  } catch {
    // sound is optional
  }
}

/** Front desk: type a name/mobile or scan a pass → one big answer card. */
export default function CheckInDesk({ branchId }: { branchId: number | null }) {
  const { t, i18n } = useTranslation();
  const { logs, stats, loading, busy, scan, checkInMember, checkOut } = useCheckIn(branchId);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchMember[]>([]);
  const [searching, setSearching] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [result, setResult] = useState<DeskResult | null>(null);
  const [allowFor, setAllowFor] = useState<DeskResult | null>(null);
  const [reason, setReason] = useState('');
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const lastScanned = useRef<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    setSearching(true);
    const id = window.setTimeout(async () => {
      try {
        const res = await api.get<{ data: SearchMember[] }>('/members', { params: { search: q, per_page: 8 } });
        setResults(res.data.data || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [query]);

  const handleOutcome = useCallback(
    (out: CheckInOutcome) => {
      if (out.kind === 'result') {
        setResult(out.result);
        if (sound) beep(out.result.state === 'ok' || out.result.state === 'warn');
      } else if (out.kind === 'queued') {
        toast.info(t('checkin.queued', '{{name}} saved offline. It will sync when the internet is back.', { name: out.name }));
      } else {
        toast.error(out.message || t('checkin.not_found', 'Pass not recognised. Search by name or mobile.'));
        if (sound) beep(false);
      }
    },
    [sound, t]
  );

  const onScan = useCallback(
    async (code: string) => {
      setScannerOpen(false);
      lastScanned.current = code;
      handleOutcome(await scan(code));
    },
    [scan, handleOutcome]
  );

  const pick = async (m: SearchMember) => {
    setQuery('');
    setResults([]);
    lastScanned.current = null;
    handleOutcome(await checkInMember(m));
  };

  const allowOnce = async () => {
    if (!allowFor || reason.trim().length < 3) return;
    const note = { reason_note: reason.trim() };
    const out = lastScanned.current
      ? await scan(lastScanned.current, note)
      : await checkInMember({ id: allowFor.member_id, first_name: allowFor.first_name, member_code: allowFor.member_code }, note);
    setAllowFor(null);
    setReason('');
    handleOutcome(out);
  };

  const doCheckOut = async (logId: number) => {
    const err = await checkOut(logId);
    if (err) toast.error(err);
    else toast.success(t('checkin.checked_out', 'Checked out'));
    setResult(null);
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
  };

  const closeResult = useCallback(() => setResult(null), []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <StatTile label={t('checkin.inside_now', 'Inside now')} value={formatNumber(stats.currently_inside, i18n.language)} tone="green" />
        <StatTile label={t('checkin.today_count', 'Came today')} value={formatNumber(stats.total_check_ins, i18n.language)} />
      </div>

      <div className="flex gap-2 items-stretch">
        <div className="flex-1 min-w-0">
          <SearchBox
            value={query}
            onChange={setQuery}
            loading={searching || busy}
            autoFocus
            placeholder={t('checkin.search', 'Name, mobile or member code')}
            onSubmit={() => {
              if (results[0]) pick(results[0]);
              else if (query.trim()) {
                const code = query.trim();
                setQuery('');
                onScan(code);
              }
            }}
          />
        </div>
        <IconButton
          label={sound ? t('checkin.sound_off', 'Turn sound off') : t('checkin.sound_on', 'Turn sound on')}
          icon={sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          variant="surface"
          onClick={toggleSound}
        />
      </div>

      <Button size="lg" fullWidth icon={<ScanLine className="w-5 h-5" />} onClick={() => setScannerOpen(true)}>
        {t('checkin.scan_pass', 'Scan pass')}
      </Button>

      {results.length > 0 && (
        <div className="ak-card overflow-hidden">
          {results.map((m) => (
            <ListRow
              key={m.id}
              divided
              onClick={() => pick(m)}
              leading={
                m.photo_url ? (
                  <img src={m.photo_url} alt="" className="w-10 h-10 rounded-full object-cover" />
                ) : (
                  <span className="w-10 h-10 rounded-full bg-ak-sunken flex items-center justify-center font-bold text-ak-ink-2">
                    {m.first_name?.[0] || '?'}
                  </span>
                )
              }
              title={m.name}
              subtitle={[m.member_code, m.phone].filter(Boolean).join(' · ')}
              trailing={<StatusPill status={m.valid_today ? (m.due > 0 ? 'due' : 'active') : 'expired'} />}
            />
          ))}
        </div>
      )}

      {result && (
        <CheckInResult
          result={result}
          onClose={closeResult}
          onCheckOut={doCheckOut}
          onAllowOnce={(r) => {
            setResult(null);
            setAllowFor(r);
          }}
          autoCloseMs={result.state === 'ok' ? 2500 : 0}
        />
      )}

      <TodayLog logs={logs} loading={loading} onCheckOut={doCheckOut} />

      <CameraScanner open={scannerOpen} onClose={() => setScannerOpen(false)} onCode={onScan} onManual={onScan} />

      <Sheet
        open={allowFor !== null}
        onClose={() => setAllowFor(null)}
        title={t('checkin.allow_title', 'Allow {{name}} once?', { name: allowFor?.first_name || '' })}
        subtitle={t('checkin.allow_sub', 'The owner will see this in the history.')}
        footer={
          <Button fullWidth disabled={reason.trim().length < 3 || busy} onClick={allowOnce}>
            {t('checkin.allow_once', 'Allow once')}
          </Button>
        }
      >
        <label className="block">
          <span className="ak-small font-semibold text-ak-ink">{t('checkin.allow_reason', 'Why? (for example: will pay tomorrow)')}</span>
          <input className="mt-1 w-full" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus maxLength={200} />
        </label>
      </Sheet>
    </div>
  );
}
