import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Plus, QrCode } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, EmptyState, IconButton, PageHeader, SearchBox, SkeletonRow } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { AddEnquirySheet } from './AddEnquirySheet';
import { EnquiryFormShare } from './EnquiryFormShare';
import { EnquiryRow } from './EnquiryRow';
import { EnquirySheet } from './EnquirySheet';
import type { Enquiry, Pipeline, Stage } from './types';

/** Enquiries: one list, stage chips, "Call today" first. Join hands over to the counter. */
export default function EnquiriesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeBranchId } = useAuth();
  const [stage, setStage] = useState<Stage>('due');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [pipe, setPipe] = useState<Pipeline>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<{ enquiry: Enquiry; log: boolean } | null>(null);
  const [adding, setAdding] = useState(false);
  const [sharing, setSharing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { per_page: 50, sort: 'followup', branch_id: activeBranchId ?? '' };
      if (stage === 'due') params.due = 1;
      else params.status = stage;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/leads', { params });
      setRows(res.data.leads?.data || []);
      setPipe(res.data.pipeline || {});
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [stage, search, activeBranchId]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  /** Make them a member, then take the fee in the counter flow (plan picked there). */
  const join = async (e: Enquiry) => {
    try {
      const res = await api.post(`/leads/${e.id}/convert`, {});
      navigate(`/counter?member_id=${res.data.member.id}&mode=new`);
    } catch (err) {
      const data = isAxiosError(err) ? err.response?.data : null;
      if (data?.code === 'duplicate_phone' && data.existing_member?.id) {
        toast.info(t('enq.already_member', '{{name}} is already a member. Opening the counter.', { name: data.existing_member.name }));
        navigate(`/counter?member_id=${data.existing_member.id}&mode=renew`);
      } else {
        toast.error(errorMessage(err));
      }
    }
  };

  const openById = async (id: number) => {
    try {
      const res = await api.get(`/leads/${id}`);
      setOpen({ enquiry: res.data, log: false });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const count = (n?: number) => (n ? ` (${n})` : '');
  const empty: Record<Stage, string> = {
    due: t('enq.empty_due', 'No calls due today'),
    new: t('enq.empty', 'No enquiries here'),
    contacted: t('enq.empty', 'No enquiries here'),
    trial_booked: t('enq.empty', 'No enquiries here'),
    converted: t('enq.empty', 'No enquiries here'),
    lost: t('enq.empty', 'No enquiries here'),
  };

  return (
    <div className="w-full min-w-0 max-w-3xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t('enq.title', 'Enquiries')}
        action={
          <div className="flex items-center gap-2">
            <IconButton
              variant="surface"
              label={t('enq.form_title', 'Enquiry form')}
              icon={<QrCode size={20} />}
              onClick={() => setSharing(true)}
            />
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" /> {t('enq.new_short', 'Enquiry')}
            </Button>
          </div>
        }
      />
      <SearchBox value={search} onChange={setSearch} placeholder={t('enq.search', 'Name or phone')} />
      <div className="overflow-x-auto -mx-1 px-1">
        <ChoiceChips
          label={t('enq.stage', 'Stage')}
          value={stage}
          onChange={setStage}
          options={[
            { value: 'due', label: `${t('enq.call_today', 'Call today')}${count(pipe.due_today)}` },
            { value: 'new', label: `${t('enq.st_new', 'New')}${count(pipe.new)}` },
            { value: 'contacted', label: `${t('enq.st_contacted', 'Talked')}${count(pipe.contacted)}` },
            { value: 'trial_booked', label: `${t('enq.st_trial', 'Trial')}${count(pipe.trial_booked)}` },
            { value: 'converted', label: `${t('enq.joined', 'Joined')}${count(pipe.converted)}` },
            { value: 'lost', label: `${t('enq.lost', 'Lost')}${count(pipe.lost)}` },
          ]}
        />
      </div>

      {loading ? (
        <div className="space-y-2">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={empty[stage]}
          actionLabel={stage === 'due' ? t('enq.new', 'New enquiry') : undefined}
          onAction={stage === 'due' ? () => setAdding(true) : undefined}
        />
      ) : (
        <div className="ak-card">
          {rows.map((e) => (
            <EnquiryRow
              key={e.id}
              enquiry={e}
              onOpen={() => setOpen({ enquiry: e, log: false })}
              onCalled={() => setOpen({ enquiry: e, log: true })}
              onJoin={() => join(e)}
            />
          ))}
        </div>
      )}

      <EnquirySheet enquiry={open?.enquiry ?? null} startLogging={open?.log} onClose={() => setOpen(null)} onChanged={load} onJoin={join} />
      <AddEnquirySheet open={adding} onClose={() => setAdding(false)} onSaved={load} onOpenEnquiry={openById} />
      <EnquiryFormShare open={sharing} onClose={() => setSharing(false)} />
    </div>
  );
}
