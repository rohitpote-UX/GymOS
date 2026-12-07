import { useTranslation } from 'react-i18next';
import React from 'react';
import { AlertTriangle, Dumbbell } from 'lucide-react';
import { Button, Sheet } from '../../../components/ui';
import type { ActiveExerciseVideo } from '../types';

interface Props {
  video: ActiveExerciseVideo | null;
  onClose: () => void;
}

export const ExerciseVideo: React.FC<Props> = ({ video, onClose }) => {
  const { t } = useTranslation();
  return (
    <Sheet
      open={Boolean(video)}
      onClose={onClose}
      title={video?.name || ''}
      subtitle={t('ui.exercise_demonstration_form_guidance', 'Exercise demonstration & form guidance')}
      footer={
        <Button fullWidth onClick={onClose}>
          {t('ui.got_it', 'Got It')}
        </Button>
      }
    >
      {video && (
        <div className="space-y-4">
          {video.has_playable_video && video.video_url ? (
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-ak-sunken border border-ak-line">
              <iframe
                src={video.video_url}
                title={video.name}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-ak-sunken border border-ak-line text-center space-y-2">
              <Dumbbell className="w-8 h-8 text-ak-muted mx-auto" />
              <p className="ak-body font-semibold text-ak-ink">{t('ui.technique_guidance', 'Technique Guidance')}</p>
              <p className="ak-small text-ak-muted">
                {t('ui.follow_prescribed_repetitions_with_contr', 'Follow prescribed repetitions with controlled form and full range of motion.')}
              </p>
            </div>
          )}

          {video.instructions && (
            <div className="space-y-1">
              <h4 className="ak-small font-semibold text-ak-ink">{t('ui.correct_execution_form', 'Correct Execution Form')}</h4>
              <p className="ak-small text-ak-ink-2 leading-relaxed">{video.instructions}</p>
            </div>
          )}

          {video.safety_notes && (
            <div className="p-3 rounded-xl bg-ak-amber-tint border border-ak-line ak-small text-ak-ink">
              <div className="font-semibold flex items-center gap-1.5 mb-0.5 text-ak-amber">
                <AlertTriangle className="w-4 h-4" />
                <span>{t('ui.safety_tip', 'Safety Tip')}</span>
              </div>
              <p className="text-ak-ink-2">{video.safety_notes}</p>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
};

export default ExerciseVideo;
