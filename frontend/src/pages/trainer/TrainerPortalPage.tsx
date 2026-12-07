import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Dumbbell, RefreshCw, Utensils } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, ChoiceChips, PageHeader, SkeletonCard, StatTile } from '../../components/ui';
import { AssignPlanSheet } from './AssignPlanSheet';
import { MemberFitness } from './MemberFitness';
import { MyMembers } from './MyMembers';
import { PtToday } from './PtToday';
import { useTrainer } from './useTrainer';

type Kind = 'workout' | 'diet' | 'both';

export default function TrainerPortalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { memberId } = useParams<{ memberId?: string }>();
  const { user } = useAuth();
  const { isOwnerOrManager, trainerFilter, setTrainerFilter, trainers, metrics, members, todaySessions, loading, error, refresh } =
    useTrainer();
  const [assignIds, setAssignIds] = useState<number[]>([]);
  const [assignKind, setAssignKind] = useState<Kind>('both');
  const [fitnessVersion, setFitnessVersion] = useState(0);

  const openAssign = (ids: number[], kind: Kind = 'both') => {
    setAssignKind(kind);
    setAssignIds(ids);
  };

  const sheet = (
    <AssignPlanSheet
      open={assignIds.length > 0}
      memberIds={assignIds}
      defaultIncludeWorkout={assignKind !== 'diet'}
      defaultIncludeDiet={assignKind !== 'workout'}
      onClose={() => setAssignIds([])}
      onAssigned={() => {
        refresh();
        setFitnessVersion((v) => v + 1); // reload the open member page
      }}
    />
  );

  if (memberId) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        <MemberFitness key={fitnessVersion} memberId={Number(memberId)} onBack={() => navigate('/trainer-portal')} onGivePlan={(id, kind) => openAssign([id], kind || 'both')} />
        {sheet}
      </div>
    );
  }

  const noPlanCount = members.filter((m) => !m.has_workout || !m.has_diet).length;
  const teamView = isOwnerOrManager && trainerFilter === 'all';

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title={t('trainer.title', 'Trainer')}
        subtitle={teamView ? t('trainer.whole_team', 'Whole team') : user?.role === 'trainer' ? user?.name : undefined}
        action={
          <Button size="sm" variant="secondary" icon={<RefreshCw className="w-4 h-4" />} onClick={refresh} disabled={loading}>
            {t('common.refresh', 'Refresh')}
          </Button>
        }
      />

      {isOwnerOrManager && trainers.length > 0 && (
        <ChoiceChips
          value={trainerFilter}
          onChange={(v) => setTrainerFilter(v)}
          options={[{ value: 'all' as const, label: t('trainer.all_trainers', 'All trainers') }, ...trainers.map((tr) => ({ value: tr.id, label: tr.name }))]}
        />
      )}

      {error && (
        <Card variant="surface" padding="sm" className="text-ak-danger ak-small">
          {error}
        </Card>
      )}

      <div className="grid grid-cols-3 gap-3">
        <StatTile label={t('trainer.members_title', 'Members')} value={String(metrics?.assigned_members_count ?? members.length)} />
        <StatTile label={t('trainer.filter_no_plan', 'No plan')} value={String(noPlanCount)} tone={noPlanCount > 0 ? 'amber' : 'neutral'} />
        <StatTile label={t('trainer.today_pt', 'PT today')} value={String(todaySessions.length)} />
      </div>

      <PtToday sessions={todaySessions} metrics={metrics} loading={loading} showTrainer={teamView} onChanged={refresh} />

      <section className="space-y-2">
        <h2 className="ak-section text-ak-ink">{t('trainer.members_title', 'Members')}</h2>
        {loading && members.length === 0 ? (
          <SkeletonCard />
        ) : (
          <MyMembers members={members} onSelectMember={(m) => navigate(`/trainer-portal/member/${m.id}`)} onAssignBulk={(ids) => openAssign(ids)} />
        )}
      </section>

      {sheet}

      <div className="grid grid-cols-3 gap-2">
        {[
          { to: '/workouts', icon: <Dumbbell className="w-4 h-4 text-ak-red shrink-0" />, label: t('trainer.workout_plan', 'Workouts') },
          { to: '/diets', icon: <Utensils className="w-4 h-4 text-ak-green shrink-0" />, label: t('trainer.diet_plan', 'Diets') },
          { to: '/exercise-library', icon: <BookOpen className="w-4 h-4 text-ak-ink-2 shrink-0" />, label: t('trainer.library', 'Library') },
        ].map((l) => (
          <Link key={l.to} to={l.to}>
            <Card variant="surface" padding="sm" interactive className="flex items-center gap-2 min-h-11">
              {l.icon}
              <span className="ak-small font-medium text-ak-ink truncate">{l.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
