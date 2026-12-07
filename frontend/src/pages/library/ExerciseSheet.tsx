import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlayCircle, RotateCcw, Upload } from 'lucide-react';
import { Button, Sheet } from '../../components/ui';
import { localName } from '../../lib/foodName';
import type { GymExerciseItem } from './types';

interface Props {
  exercise: GymExerciseItem | null;
  canManageVideo: boolean;
  onClose: () => void;
  onAddVideo: (ex: GymExerciseItem) => void;
  onRestoreDefault: (ex: GymExerciseItem) => void;
}

/** How to do it, safety, and the video — the video only loads after a tap (saves mobile data). */
export function ExerciseSheet({ exercise, canManageVideo, onClose, onAddVideo, onRestoreDefault }: Props) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);

  useEffect(() => setPlaying(false), [exercise?.id]);

  if (!exercise) return null;
  const video = exercise.resolved_video;
  const name = localName(exercise);

  return (
    <Sheet
      open={!!exercise}
      onClose={onClose}
      title={name}
      subtitle={name !== exercise.name ? exercise.name : exercise.target_muscle_group}
    >
      <div className="space-y-4">
        {video.has_playable_video && video.embed_url ? (
          playing ? (
            <div className="relative aspect-video rounded-xl overflow-hidden bg-ak-sunken">
              <iframe
                src={video.embed_url}
                title={exercise.name}
                className="absolute inset-0 w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <Button variant="secondary" fullWidth icon={<PlayCircle className="w-5 h-5" />} onClick={() => setPlaying(true)}>
              {video.is_override ? t('library.play_gym_video', 'Play gym video') : t('library.play_video', 'Play video')}
            </Button>
          )
        ) : (
          <p className="ak-small text-ak-muted">{t('library.no_video', 'No video yet. Follow the steps below.')}</p>
        )}

        {(exercise.instructions || video.instructions) && (
          <div>
            <h3 className="ak-small font-semibold text-ak-ink mb-1">{t('library.how_to', 'How to do it')}</h3>
            <p className="ak-small text-ak-ink-2 leading-relaxed">{exercise.instructions || video.instructions}</p>
          </div>
        )}
        {(exercise.safety_notes || video.safety_notes) && (
          <div>
            <h3 className="ak-small font-semibold text-ak-ink mb-1">{t('library.safety', 'Safety')}</h3>
            <p className="ak-small text-ak-ink-2 leading-relaxed">{exercise.safety_notes || video.safety_notes}</p>
          </div>
        )}

        {canManageVideo && (
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" size="sm" icon={<Upload className="w-4 h-4" />} onClick={() => onAddVideo(exercise)}>
              {exercise.is_overridden ? t('library.change_video', 'Change gym video') : t('library.add_video', 'Add gym video')}
            </Button>
            {exercise.is_overridden && (
              <Button variant="ghost" size="sm" icon={<RotateCcw className="w-4 h-4" />} onClick={() => onRestoreDefault(exercise)}>
                {t('library.restore_default', 'Use default video')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
