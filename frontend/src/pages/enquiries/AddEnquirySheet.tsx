import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, Sheet } from '../../components/ui';
import { dayFromToday, GOALS, SOURCES } from './types';

interface Duplicate {
  kind: 'member' | 'lead';
  id: number;
  name: string;
  code: string | null;
}

/** Name + phone is enough. Warns if the phone is already a member or an open enquiry. */
export function AddEnquirySheet({
  open,
  onClose,
  onSaved,
  onOpenEnquiry,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onOpenEnquiry: (id: number) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState<(typeof SOURCES)[number]>('walk_in');
  const [goal, setGoal] = useState<(typeof GOALS)[number]>('general_fitness');
  const [callIn, setCallIn] = useState(1);
  const [dup, setDup] = useState<Duplicate | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setPhone('');
    setSource('walk_in');
    setGoal('general_fitness');
    setCallIn(1);
    setDup(null);
  }, [open]);

  const save = async (allowDuplicate = false) => {
    setBusy(true);
    try {
      await api.post('/leads', {
        name: name.trim(),
        phone,
        source,
        fitness_goal: goal,
        followup_date: dayFromToday(callIn),
        allow_duplicate: allowDuplicate || undefined,
      });
      toast.success(t('enq.added', 'Enquiry added'));
      onSaved();
      onClose();
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 409 && err.response.data?.duplicate) {
        setDup(err.response.data.duplicate);
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('enq.new', 'New enquiry')}>
      <div className="space-y-3">
        <Field label={t('enq.name', 'Name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        <Field
          label={t('enq.phone', 'Mobile number')}
          inputMode="numeric"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value.replace(/[^\d+]/g, '').slice(0, 13));
            setDup(null);
          }}
        />

        {dup && (
          <div role="alert" className="rounded-2xl border border-ak-line bg-ak-amber-tint p-3 space-y-2">
            <p className="ak-small font-semibold text-ak-ink">
              {dup.kind === 'member'
                ? t('enq.dup_member', 'Already a member: {{name}} ({{code}})', { name: dup.name, code: dup.code })
                : t('enq.dup_lead', 'Already asked before: {{name}}', { name: dup.name })}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onClose();
                  if (dup.kind === 'member') navigate(`/members/${dup.id}`);
                  else onOpenEnquiry(dup.id);
                }}
              >
                {dup.kind === 'member' ? t('enq.open_member', 'Open member') : t('enq.open_enquiry', 'Open enquiry')}
              </Button>
              <Button size="sm" variant="ghost" loading={busy} onClick={() => save(true)}>
                {t('enq.add_anyway', 'Add anyway')}
              </Button>
            </div>
          </div>
        )}

        <ChoiceChips
          label={t('enq.came_from', 'How they found us')}
          value={source}
          onChange={setSource}
          options={SOURCES.map((s) => ({ value: s, label: t(`enq.src_${s}`) }))}
        />
        <ChoiceChips
          label={t('enq.goal', 'Goal')}
          value={goal}
          onChange={setGoal}
          options={GOALS.map((g) => ({ value: g, label: t(`enq.goal_${g}`) }))}
        />
        <ChoiceChips
          label={t('enq.first_call', 'Call them')}
          value={callIn}
          onChange={setCallIn}
          options={[
            { value: 0, label: t('enq.today', 'Today') },
            { value: 1, label: t('enq.tomorrow', 'Tomorrow') },
            { value: 3, label: t('enq.in_days', 'In {{count}} days', { count: 3 }) },
          ]}
        />
        <Button
          size="lg"
          fullWidth
          loading={busy && !dup}
          disabled={name.trim().length < 2 || phone.replace(/\D/g, '').length < 10 || !!dup}
          onClick={() => save(false)}
        >
          {t('enq.save', 'Save')}
        </Button>
      </div>
    </Sheet>
  );
}
