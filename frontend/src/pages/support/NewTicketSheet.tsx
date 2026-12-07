import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, ListRow, SearchBox, Sheet } from '../../components/ui';
import { APP_CATEGORIES, MEMBER_CATEGORIES, PRIORITIES, TEXTAREA_CLS, type Priority, type Scope } from './types';
import { useTicketText } from './useTicketText';

interface MemberHit {
  id: number;
  member_code: string;
  first_name: string;
  last_name?: string | null;
}

/** Report a problem: a member's complaint at the gym, or a question for the app team. */
export function NewTicketSheet({
  open,
  scope: startScope,
  onClose,
  onSaved,
}: {
  open: boolean;
  scope: Scope;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const tx = useTicketText();
  const [scope, setScope] = useState<Scope>(startScope);
  const [category, setCategory] = useState<string>('equipment');
  const [priority, setPriority] = useState<Priority>('medium');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [member, setMember] = useState<MemberHit | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<MemberHit[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setScope(startScope);
    setCategory(startScope === 'gym_member' ? 'equipment' : 'software_bug');
    setPriority('medium');
    setSubject('');
    setText('');
    setMember(null);
    setQ('');
  }, [open, startScope]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get('/members', { params: { search: q.trim(), per_page: 6 } })
        .then((res) => setHits(res.data.data || res.data.members?.data || []))
        .catch(() => setHits([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const cats = scope === 'gym_member' ? MEMBER_CATEGORIES : APP_CATEGORIES;

  const save = async () => {
    setBusy(true);
    try {
      await api.post('/support-tickets', {
        scope,
        category,
        priority,
        subject: subject.trim(),
        description: text.trim(),
        member_id: scope === 'gym_member' && member ? member.id : null,
      });
      toast.success(t('sup.created', 'Ticket saved'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('sup.new', 'New ticket')}>
      <div className="space-y-4">
        <ChoiceChips
          label={t('sup.about', 'About')}
          value={scope}
          onChange={(v) => {
            setScope(v);
            setCategory(v === 'gym_member' ? 'equipment' : 'software_bug');
          }}
          options={[
            { value: 'gym_member', label: t('sup.scope_member', 'Gym problem') },
            { value: 'saas_platform', label: t('sup.scope_app', 'Help from app team') },
          ]}
        />
        <div className="space-y-2">
          <p className="ak-small font-semibold text-ak-ink">{t('sup.what', 'What is it about?')}</p>
          <ChoiceChips
            label={t('sup.what', 'What is it about?')}
            value={category}
            onChange={setCategory}
            options={cats.map((c) => ({ value: c, label: tx.category(c) }))}
          />
        </div>
        <Field
          label={t('sup.subject', 'Short title')}
          value={subject}
          maxLength={150}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={t('sup.subject_eg', 'e.g. Treadmill 2 belt slipping')}
        />
        <label className="block space-y-1">
          <span className="ak-small font-semibold text-ak-ink">{t('sup.details', 'Details')}</span>
          <textarea className={TEXTAREA_CLS} value={text} onChange={(e) => setText(e.target.value)} />
        </label>

        {scope === 'gym_member' && (
          <div className="space-y-2">
            <p className="ak-small font-semibold text-ak-ink">{t('sup.member', 'Member (optional)')}</p>
            {member ? (
              <div className="flex items-center gap-2 rounded-2xl bg-ak-sunken p-3">
                <span className="flex-1 ak-body text-ak-ink">
                  {member.first_name} {member.last_name ?? ''} · {member.member_code}
                </span>
                <button
                  type="button"
                  className="p-2 cursor-pointer text-ak-muted"
                  aria-label={t('sup.clear', 'Remove')}
                  onClick={() => setMember(null)}
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <SearchBox value={q} onChange={setQ} placeholder={t('sup.member_search', 'Search member by name or phone')} />
                {hits.length > 0 && (
                  <div className="ak-card">
                    {hits.map((m) => (
                      <ListRow
                        key={m.id}
                        divided
                        title={`${m.first_name} ${m.last_name ?? ''}`.trim()}
                        subtitle={m.member_code}
                        onClick={() => {
                          setMember(m);
                          setQ('');
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <ChoiceChips
          label={t('sup.priority', 'How urgent')}
          value={priority}
          onChange={setPriority}
          options={PRIORITIES.map((p) => ({ value: p, label: tx.priority(p) }))}
        />

        <Button size="lg" fullWidth loading={busy} disabled={subject.trim().length < 3 || !text.trim()} onClick={save}>
          {t('sup.save', 'Save ticket')}
        </Button>
      </div>
    </Sheet>
  );
}
