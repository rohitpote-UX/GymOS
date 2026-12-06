import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Dumbbell, RefreshCw, Utensils } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Card, EmptyState, ListRow, PageHeader, SkeletonCard, StatTile, StatusPill } from '../../components/ui';
import { MemberFitness } from './MemberFitness';
import { MyMembers } from './MyMembers';
import { useTrainer } from './useTrainer';

export default function TrainerPortalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { memberId } = useParams<{ memberId?: string }>();
  const { user } = useAuth();
  const { metrics, members, sessions, loading, error, refresh } = useTrainer();
  const [completingId, setCompletingId] = useState<number | null>(null);

  const selectedMemberId = memberId ? Number(memberId) : null;

  const handleQuickDone = async (sessionId: number) => {
    setCompletingId(sessionId);
    try {
      await api.post(`/trainer-portal/sessions/${sessionId}/complete`, { status: 'completed' });
      toast.success(t('trainer.pt_done', 'Marked done'));
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCompletingId(null);
    }
  };

  if (selectedMemberId) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <MemberFitness
          memberId={selectedMemberId}
          onBack={() => navigate('/trainer-portal')}
          onGivePlan={(_id, kind) => navigate(kind === 'diet' ? '/diets' : '/workouts')}
        />
      </div>
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaySessions = sessions.filter((s) => s.scheduled_at?.startsWith(todayIso));
  const noPlanCount = members.filter((m) => !m.has_workout || !m.has_diet).length;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('trainer.title', 'Trainer')}
        subtitle={`${user?.name || ''}${noPlanCount > 0 ? ` · ${t('trainer.members_no_plan', '{{count}} have no plan', { count: noPlanCount })}` : ''}`}
        action={
          <Button size="sm" variant="secondary" icon={<RefreshCw className="w-4 h-4" />} onClick={refresh} disabled={loading}>
            {t('common.refresh', 'Refresh')}
          </Button>
        }
      />

      {error && (
        <Card variant="surface" padding="sm" className="text-ak-danger ak-small">
          {error}
        </Card>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatTile label={t('trainer.my_members', 'My members')} value={String(metrics?.assigned_members_count ?? members.length)} />
        <StatTile label={t('trainer.filter_no_plan', 'No plan')} value={String(noPlanCount)} tone={noPlanCount > 0 ? 'amber' : 'neutral'} />
        <StatTile label={t('trainer.today_pt', 'PT today')} value={String(todaySessions.length)} />
      </div>

      {/* PT sessions today */}
      <div className="space-y-2">
        <h2 className="ak-h3 font-bold text-ak-ink">{t('trainer.today_pt', 'Today')}</h2>
        {loading && sessions.length === 0 ? (
          <SkeletonCard />
        ) : todaySessions.length === 0 ? (
          <EmptyState title={t('trainer.today_pt', 'PT today')} description={t('trainer.no_pt_today', 'No PT sessions scheduled today')} />
        ) : (
          <Card variant="surface" padding="none" className="divide-y divide-ak-line overflow-hidden">
            {todaySessions.map((sess) => {
              const done = sess.status === 'completed';
              const memberName = sess.member ? `${sess.member.first_name} ${sess.member.last_name || ''}`.trim() : 'Member';
              const timeStr = new Date(sess.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              return (
                <ListRow
                  key={sess.id}
                  title={memberName}
                  subtitle={`${timeStr}${sess.notes ? ` · ${sess.notes}` : ''}`}
                  trailing={
                    done ? (
                      <StatusPill status="paid" label={t('trainer.pt_done', 'Done')} />
                    ) : (
                      <Button size="sm" variant="primary" loading={completingId === sess.id} onClick={() => handleQuickDone(sess.id)}>
                        {t('trainer.pt_done', 'Done')}
                      </Button>
                    )
                  }
                />
              );
            })}
          </Card>
        )}
      </div>

      {/* My members */}
      <div className="space-y-2">
        <h2 className="ak-h3 font-bold text-ak-ink">{t('trainer.my_members', 'My members')}</h2>
        {loading && members.length === 0 ? (
          <SkeletonCard />
        ) : (
          <MyMembers
            members={members}
            onSelectMember={(m) => navigate(`/trainer-portal/member/${m.id}`)}
          />
        )}
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-3 gap-2">
        <Link to="/workouts">
          <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-ak-red shrink-0" />
            <span className="ak-body-sm font-medium text-ak-ink truncate">{t('trainer.workout_plan', 'Workouts')}</span>
          </Card>
        </Link>
        <Link to="/diets">
          <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-ak-green shrink-0" />
            <span className="ak-body-sm font-medium text-ak-ink truncate">{t('trainer.diet_plan', 'Diets')}</span>
          </Card>
        </Link>
        <Link to="/exercise-library">
          <Card variant="surface" padding="sm" interactive className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-ak-ink-2 shrink-0" />
            <span className="ak-body-sm font-medium text-ak-ink truncate">{t('trainer.library', 'Library')}</span>
          </Card>
        </Link>
      </div>
    </div>
  );
}
