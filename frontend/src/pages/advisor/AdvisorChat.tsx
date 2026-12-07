import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, Loader2, Send } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { IconButton } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  metrics?: Record<string, unknown>;
}

/** Chips show the question in the user's language; the server matches the English text, so that is what is sent. */
const QUICK = [
  { key: 'adv.q_revenue', en: 'Why did revenue change this month?' },
  { key: 'adv.q_plans', en: 'Which membership plans generate the most revenue?' },
  { key: 'adv.q_risk', en: 'Which members are at risk of not renewing?' },
  { key: 'adv.q_margin', en: 'Which products have the highest gross margin?' },
  { key: 'adv.q_branch', en: 'Which branch is performing best?' },
  { key: 'adv.q_expense', en: 'What expenses increased this month?' },
  { key: 'adv.q_focus', en: 'What should I focus on this week?' },
];

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function AdvisorChat() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [msgs, asking]);

  const ask = async (shown: string, sent = shown) => {
    if (!sent.trim() || asking) return;
    setMsgs((p) => [...p, { id: `u-${Date.now()}`, sender: 'user', text: shown, time: now() }]);
    setInput('');
    setAsking(true);
    try {
      const res = await api.post('/ai-advisor/ask', { question: sent });
      setMsgs((p) => [
        ...p,
        { id: `a-${Date.now()}`, sender: 'ai', text: res.data.answer || '—', time: now(), metrics: res.data.underlying_metrics },
      ]);
    } catch (err) {
      setMsgs((p) => [...p, { id: `e-${Date.now()}`, sender: 'ai', text: errorMessage(err), time: now() }]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="ak-card flex flex-col h-[520px] overflow-hidden">
      <div className="flex-1 p-4 overflow-y-auto space-y-3">
        <div className="max-w-xl rounded-2xl bg-ak-sunken p-3 ak-small text-ak-ink">
          {t('adv.welcome', 'Hello {{name}}. Ask me about your money, members, shop or branches. I answer from your own gym data.', {
            name: user?.name ?? '',
          })}
        </div>
        {msgs.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-xl rounded-2xl p-3 ak-small whitespace-pre-wrap ${m.sender === 'user' ? 'bg-ak-ink text-ak-chalk' : 'bg-ak-sunken text-ak-ink'}`}
            >
              {m.text}
              {m.metrics && (
                <div className="mt-2 pt-2 border-t border-ak-line">
                  <button
                    type="button"
                    className="ak-tiny font-semibold text-ak-ink-2 flex items-center gap-1 cursor-pointer min-h-8"
                    onClick={() => setOpenId(openId === m.id ? null : m.id)}
                  >
                    {openId === m.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    {t('adv.numbers', 'Numbers used ({{count}})', { count: Object.keys(m.metrics).length })}
                  </button>
                  {openId === m.id && (
                    <pre className="mt-1 ak-tiny text-ak-muted overflow-x-auto">{JSON.stringify(m.metrics, null, 2)}</pre>
                  )}
                </div>
              )}
            </div>
            <span className="ak-tiny text-ak-muted mt-0.5 px-1">{m.time}</span>
          </div>
        ))}
        {asking && (
          <p className="flex items-center gap-2 ak-small text-ak-muted">
            <Loader2 size={16} className="animate-spin" /> {t('adv.thinking', 'Looking at your data…')}
          </p>
        )}
        <div ref={end} />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar px-3 py-2 border-t border-ak-line">
        {QUICK.map((q) => (
          <button
            key={q.key}
            type="button"
            disabled={asking}
            onClick={() => ask(t(q.key, q.en), q.en)}
            className="shrink-0 rounded-full border border-ak-line bg-ak-surface px-3 min-h-9 ak-small text-ak-ink cursor-pointer disabled:opacity-50"
          >
            {t(q.key, q.en)}
          </button>
        ))}
      </div>

      <form
        className="flex items-center gap-2 p-3 border-t border-ak-line"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={asking}
          placeholder={t('adv.ask_ph', 'Ask about money, members or expenses')}
          className="flex-1 min-h-11 px-3 rounded-xl bg-ak-sunken border border-ak-line ak-body text-ak-ink focus:outline-none focus:border-ak-red"
        />
        <IconButton label={t('adv.ask', 'Ask')} icon={<Send size={18} />} type="submit" disabled={asking || !input.trim()} />
      </form>
    </div>
  );
}
