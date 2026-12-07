import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dumbbell, PlayCircle, Settings, Star } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Card, ChoiceChips, EmptyState, ListRow, PageHeader, SearchBox, SkeletonRow } from '../../components/ui';
import { localName } from '../../lib/foodName';
import { ExerciseSheet } from './ExerciseSheet';
import { LibraryModals } from './LibraryModals';
import type { GymExerciseItem, GymVideoSettings } from './types';

/** Muscle chips → the categories they cover. */
const MUSCLES: Record<string, string[]> = {
  chest: ['chest'],
  back: ['back'],
  shoulders: ['shoulders'],
  arms: ['biceps', 'triceps', 'arms'],
  legs: ['legs', 'glutes'],
  core: ['core', 'abs_core'],
  cardio: ['cardio', 'mobility', 'full_body'],
};

const EMPTY_VIDEO_FORM = { title: '', provider: 'youtube', video_url: '', creator_name: '', attribution_text: '', set_as_active_override: true };

export const ExerciseLibraryPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isOwnerOrManager = user?.role === 'gym_owner' || user?.role === 'branch_manager' || user?.role === 'super_admin';
  const canManageVideo = isOwnerOrManager || user?.role === 'trainer';

  const [exercises, setExercises] = useState<GymExerciseItem[]>([]);
  const [favourites, setFavourites] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<string>('all');
  const [open, setOpen] = useState<GymExerciseItem | null>(null);

  const [uploadFor, setUploadFor] = useState<GymExerciseItem | null>(null);
  const [videoForm, setVideoForm] = useState(EMPTY_VIDEO_FORM);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<GymVideoSettings>({ allow_trainer_uploads: true, enable_member_library: true, require_approval: false });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [libRes, favRes] = await Promise.all([
        api.get<GymExerciseItem[]>('/exercise-library'),
        api.get<{ exercise_ids: number[] }>('/exercise-favourites').catch(() => ({ data: { exercise_ids: [] } })),
      ]);
      setExercises(Array.isArray(libRes.data) ? libRes.data : []);
      setFavourites(favRes.data.exercise_ids || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (isOwnerOrManager) {
      api.get('/exercise-library/settings/config').then((res) => setSettings(res.data)).catch(() => {});
    }
  }, [load, isOwnerOrManager]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = exercises.filter((ex) => {
      if (muscle === 'saved' && !favourites.includes(ex.id)) return false;
      if (muscle !== 'all' && muscle !== 'saved' && !(MUSCLES[muscle] || []).includes(ex.category)) return false;
      if (!q) return true;
      return [ex.name, ex.name_hi, ex.name_mr, ex.target_muscle_group].some((v) => v && v.toLowerCase().includes(q));
    });
    // Saved ones first, then A–Z.
    return list.sort((a, b) => Number(favourites.includes(b.id)) - Number(favourites.includes(a.id)) || a.name.localeCompare(b.name));
  }, [exercises, favourites, muscle, search]);

  const toggleFavourite = async (ex: GymExerciseItem) => {
    const saved = favourites.includes(ex.id);
    setFavourites((f) => (saved ? f.filter((id) => id !== ex.id) : [...f, ex.id]));
    try {
      if (saved) await api.delete(`/exercise-favourites/${ex.id}`);
      else await api.post('/exercise-favourites', { exercise_id: ex.id });
    } catch (err) {
      setFavourites((f) => (saved ? [...f, ex.id] : f.filter((id) => id !== ex.id)));
      toast.error(errorMessage(err));
    }
  };

  const openUpload = (ex: GymExerciseItem) => {
    setOpen(null);
    setUploadFor(ex);
    setVideoForm({ ...EMPTY_VIDEO_FORM, title: `${user?.gym?.name || ''} ${ex.name}`.trim(), creator_name: user?.name || '' });
  };

  const saveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFor) return;
    setSubmitting(true);
    try {
      await api.post(`/exercise-library/${uploadFor.id}/custom-video`, videoForm);
      toast.success(t('library.video_saved', 'Gym video saved. Members will see it.'));
      setUploadFor(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const restoreDefault = async (ex: GymExerciseItem) => {
    try {
      await api.post(`/exercise-library/${ex.id}/restore-default`);
      toast.success(t('library.default_restored', 'Default video is back'));
      setOpen(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.put('/exercise-library/settings/config', settings);
      toast.success(t('common.saved', 'Saved'));
      setShowSettings(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const chips = [
    { value: 'all', label: t('library.all', 'All') },
    { value: 'saved', label: `★ ${t('library.saved', 'Saved')}` },
    ...Object.keys(MUSCLES).map((m) => ({ value: m, label: t(`library.muscle_${m}`, m) })),
  ];

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-4">
      <PageHeader
        title={t('library.title', 'Exercise library')}
        subtitle={t('library.count', '{{count}} exercises', { count: exercises.length })}
        action={
          isOwnerOrManager ? (
            <Button size="sm" variant="secondary" icon={<Settings className="w-4 h-4" />} onClick={() => setShowSettings(true)}>
              {t('library.settings', 'Settings')}
            </Button>
          ) : undefined
        }
      />

      <SearchBox value={search} onChange={setSearch} placeholder={t('library.search', 'Search: squat, स्क्वाट, chest…')} />
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
        <ChoiceChips value={muscle} onChange={setMuscle} options={chips} className="flex-nowrap" />
      </div>

      <Card padding="none" className="overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="w-6 h-6" />}
            title={muscle === 'saved' ? t('library.none_saved', 'Tap ☆ on an exercise to save it here') : t('library.none_found', 'No exercise found')}
          />
        ) : (
          shown.map((ex) => {
            const saved = favourites.includes(ex.id);
            const name = localName(ex);
            return (
              <ListRow
                key={ex.id}
                divided
                onClick={() => setOpen(ex)}
                title={name}
                subtitle={[name !== ex.name ? ex.name : null, ex.target_muscle_group, t(`trainer.level_${ex.difficulty_level}`, ex.difficulty_level)]
                  .filter(Boolean)
                  .join(' · ')}
                leading={
                  <button
                    type="button"
                    aria-label={saved ? t('library.unsave', 'Remove from saved') : t('library.save', 'Save')}
                    aria-pressed={saved}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavourite(ex);
                    }}
                    className="w-11 h-11 -m-2 flex items-center justify-center rounded-full cursor-pointer"
                  >
                    <Star className={`w-5 h-5 ${saved ? 'fill-current text-ak-amber' : 'text-ak-muted'}`} />
                  </button>
                }
                trailing={ex.resolved_video?.has_playable_video ? <PlayCircle className="w-5 h-5 text-ak-muted" aria-hidden="true" /> : undefined}
              />
            );
          })
        )}
      </Card>

      <ExerciseSheet
        exercise={open}
        canManageVideo={canManageVideo}
        onClose={() => setOpen(null)}
        onAddVideo={openUpload}
        onRestoreDefault={restoreDefault}
      />

      <LibraryModals
        activeWatchVideo={null}
        setActiveWatchVideo={() => {}}
        uploadModalExercise={uploadFor}
        setUploadModalExercise={setUploadFor}
        customVideoForm={videoForm}
        setCustomVideoForm={setVideoForm}
        onUploadCustomVideo={saveVideo}
        showSettingsModal={showSettings}
        setShowSettingsModal={setShowSettings}
        settings={settings}
        setSettings={setSettings}
        onSaveSettings={saveSettings}
        isSubmitting={submitting}
        getYouTubeId={(url: string) => url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{8,32})/)?.[1] ?? null}
      />
    </div>
  );
};

export default ExerciseLibraryPage;
