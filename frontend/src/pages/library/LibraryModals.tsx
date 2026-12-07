import { useTranslation } from 'react-i18next';
import React from 'react';
import { AlertTriangle, CheckCircle2, Dumbbell, Plus, Settings, X } from 'lucide-react';
import type { GymExerciseItem, GymVideoSettings } from './types';

interface Props {
  activeWatchVideo: GymExerciseItem | null;
  setActiveWatchVideo: (v: GymExerciseItem | null) => void;
  uploadModalExercise: GymExerciseItem | null;
  setUploadModalExercise: (v: GymExerciseItem | null) => void;
  customVideoForm: {
    title: string;
    provider: string;
    video_url: string;
    creator_name: string;
    attribution_text: string;
    set_as_active_override: boolean;
  };
  setCustomVideoForm: (v: any) => void;
  onUploadCustomVideo: (e: React.FormEvent) => void;
  showSettingsModal: boolean;
  setShowSettingsModal: (v: boolean) => void;
  settings: GymVideoSettings;
  setSettings: (v: GymVideoSettings) => void;
  onSaveSettings: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  getYouTubeId: (url: string) => string | null;
}

export const LibraryModals: React.FC<Props> = (p) => {
  const { t } = useTranslation();
  return (
    <>
      {p.activeWatchVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-gym-card border border-gym rounded-2xl w-full max-w-2xl overflow-hidden shadow-[var(--ak-shadow-card)]">
            <div className="p-4 border-b border-gym flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-gym-primary truncate">
                    {p.activeWatchVideo.name}
                  </h3>
                  {p.activeWatchVideo.resolved_video.is_override ? (
                    <span className="px-2 py-0.5 rounded-md text-[13px] font-extrabold bg-gym-red text-white">{t('fit.gym_video', 'Gym Video')}</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[13px] font-extrabold bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700">
                      {t('fit.platform_tutorial', 'Platform Tutorial')}
                    </span>
                  )}
                </div>
                {(p.activeWatchVideo.name_mr || p.activeWatchVideo.name_hi) && (
                  <p className="text-xs text-gym-secondary mt-0.5">
                    {p.activeWatchVideo.name_mr} • {p.activeWatchVideo.name_hi}
                  </p>
                )}
              </div>
              <button onClick={() => p.setActiveWatchVideo(null)} className="text-gym-secondary hover:text-gym-primary p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {p.activeWatchVideo.resolved_video.has_playable_video && p.activeWatchVideo.resolved_video.embed_url ? (
              <div className="relative aspect-video bg-black">
                <iframe
                  src={p.activeWatchVideo.resolved_video.embed_url}
                  title={p.activeWatchVideo.name}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-6 bg-gym-base/50 text-center space-y-2 border-b border-gym">
                <Dumbbell className="w-10 h-10 text-gym-secondary mx-auto opacity-50" />
                <h4 className="text-sm font-bold text-gym-primary">{t('fit.instructions_visual_guide', 'Instructions & Visual Guide')}</h4>
                <p className="text-xs text-gym-secondary">{t('fit.no_tutorial_video_is_currently', 'No tutorial video is currently attached for this exercise.')}</p>
              </div>
            )}

            <div className="p-4 space-y-3 max-h-60 overflow-y-auto text-xs">
              {p.activeWatchVideo.instructions && (
                <div>
                  <h4 className="font-bold text-gym-primary mb-1 text-[13px]">{t('fit.step_by_step_technique', 'Step-by-Step Technique')}</h4>
                  <p className="text-gym-secondary leading-relaxed">{p.activeWatchVideo.instructions}</p>
                </div>
              )}
              {p.activeWatchVideo.safety_notes && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
                  <div className="font-bold flex items-center gap-1.5 mb-0.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{t('fit.safety_injury_prevention_notes', 'Safety & Injury Prevention Notes')}</span>
                  </div>
                  <p className="text-[13px] leading-relaxed">{p.activeWatchVideo.safety_notes}</p>
                </div>
              )}
            </div>

            <div className="p-3 bg-gym-base border-t border-gym flex items-center justify-between text-xs">
              <span className="text-gym-secondary text-[13px]">
                {p.activeWatchVideo.resolved_video.creator_name
                  ? `Demonstration provided by: ${p.activeWatchVideo.resolved_video.creator_name}`
                  : 'Gym Management SaaS Centralized Library'}
              </span>
              <button onClick={() => p.setActiveWatchVideo(null)} className="px-4 py-1.5 rounded-lg bg-gym-card border border-gym font-bold text-gym-primary hover:border-gym-red">
                {t('fit.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {p.uploadModalExercise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-gym-card border border-gym rounded-2xl w-full max-w-lg overflow-hidden shadow-[var(--ak-shadow-card)]">
            <div className="p-5 border-b border-gym flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gym-primary flex items-center gap-2">
                  <Plus className="w-5 h-5 text-gym-red" />
                  {t('fit.add_gym_video', 'Add Gym Video:')} {p.uploadModalExercise.name}
                </h3>
                <p className="text-xs text-gym-secondary mt-0.5">
                  {t('fit.this_custom_video_will_be', 'This custom video will be shown exclusively to your gym members and trainers.')}
                </p>
              </div>
              <button onClick={() => p.setUploadModalExercise(null)} className="text-gym-secondary hover:text-gym-primary p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={p.onUploadCustomVideo} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gym-primary mb-1">{t('fit.tutorial_title', 'Tutorial Title *')}</label>
                <input type="text" required value={p.customVideoForm.title} onChange={(e) => p.setCustomVideoForm({ ...p.customVideoForm, title: e.target.value })} className="w-full px-3.5 py-2 bg-gym-base border border-gym rounded-xl text-xs font-medium text-gym-primary focus:outline-none focus:border-gym-red" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gym-primary mb-1">{t('fit.youtube_video_link', 'YouTube Video Link *')}</label>
                <input type="url" required value={p.customVideoForm.video_url} onChange={(e) => p.setCustomVideoForm({ ...p.customVideoForm, video_url: e.target.value })} placeholder={t('fit.https_www_youtube_com_watch', 'https://www.youtube.com/watch?v=... or https://youtu.be/...')} className="w-full px-3.5 py-2 bg-gym-base border border-gym rounded-xl text-xs font-medium text-gym-primary focus:outline-none focus:border-gym-red" />
              </div>
              {p.customVideoForm.video_url && p.getYouTubeId(p.customVideoForm.video_url) && (
                <div className="space-y-1.5">
                  <span className="text-[13px] font-bold text-emerald-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('fit.valid_video_preview_privacy_enhanced', 'Valid Video Preview (Privacy-Enhanced Player)')}
                  </span>
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-gym">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${p.getYouTubeId(p.customVideoForm.video_url)}?rel=0&modestbranding=1`}
                      title={t('fit.preview', 'Preview')}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-gym-primary mb-1">{t('fit.demonstrated_uploaded_by', 'Demonstrated / Uploaded By')}</label>
                <input type="text" value={p.customVideoForm.creator_name} onChange={(e) => p.setCustomVideoForm({ ...p.customVideoForm, creator_name: e.target.value })} placeholder={t('fit.e_g_head_coach_rohit', 'e.g. Head Coach Rohit')} className="w-full px-3.5 py-2 bg-gym-base border border-gym rounded-xl text-xs font-medium text-gym-primary focus:outline-none focus:border-gym-red" />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input type="checkbox" id="active_override" checked={p.customVideoForm.set_as_active_override} onChange={(e) => p.setCustomVideoForm({ ...p.customVideoForm, set_as_active_override: e.target.checked })} className="rounded border-gym text-gym-red focus:ring-gym-red cursor-pointer" />
                <label htmlFor="active_override" className="text-xs font-semibold text-gym-primary cursor-pointer">
                  {t('fit.activate_immediately_as_primary_override', 'Activate immediately as primary override for our gym')}
                </label>
              </div>
              <div className="pt-4 border-t border-gym flex items-center justify-end gap-3">
                <button type="button" onClick={() => p.setUploadModalExercise(null)} className="px-4 py-2 rounded-xl border border-gym text-xs font-bold text-gym-secondary hover:text-gym-primary">{t('fit.cancel', 'Cancel')}</button>
                <button type="submit" disabled={p.isSubmitting} className="px-5 py-2 rounded-xl bg-gym-red hover:bg-gym-red-hover text-white text-xs font-bold shadow-[var(--ak-shadow-card)] disabled:opacity-50">
                  {p.isSubmitting ? 'Saving...' : 'Set as Gym Tutorial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {p.showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-gym-card border border-gym rounded-2xl w-full max-w-md overflow-hidden shadow-[var(--ak-shadow-card)]">
            <div className="p-5 border-b border-gym flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gym-primary flex items-center gap-2">
                  <Settings className="w-5 h-5 text-gym-red" />
                  {t('fit.video_library_configuration', 'Video Library Configuration')}
                </h3>
                <p className="text-xs text-gym-secondary mt-0.5">{t('fit.control_staff_permissions_and_member', 'Control staff permissions and member access')}</p>
              </div>
              <button onClick={() => p.setShowSettingsModal(false)} className="text-gym-secondary hover:text-gym-primary p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={p.onSaveSettings} className="p-5 space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-gym-base border border-gym">
                <div>
                  <div className="text-xs font-bold text-gym-primary">{t('fit.allow_trainer_video_uploads', 'Allow Trainer Video Uploads')}</div>
                  <div className="text-[13px] text-gym-secondary">{t('fit.trainers_can_upload_custom_gym', 'Trainers can upload custom gym tutorials')}</div>
                </div>
                <input type="checkbox" checked={p.settings.allow_trainer_uploads} onChange={(e) => p.setSettings({ ...p.settings, allow_trainer_uploads: e.target.checked })} className="w-4 h-4 rounded border-gym text-gym-red cursor-pointer" />
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-gym-base border border-gym">
                <div>
                  <div className="text-xs font-bold text-gym-primary">{t('fit.enable_member_video_library', 'Enable Member Video Library')}</div>
                  <div className="text-[13px] text-gym-secondary">{t('fit.members_can_browse_tutorials_inside', 'Members can browse tutorials inside portal')}</div>
                </div>
                <input type="checkbox" checked={p.settings.enable_member_library} onChange={(e) => p.setSettings({ ...p.settings, enable_member_library: e.target.checked })} className="w-4 h-4 rounded border-gym text-gym-red cursor-pointer" />
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-gym-base border border-gym">
                <div>
                  <div className="text-xs font-bold text-gym-primary">{t('fit.require_owner_approval', 'Require Owner Approval')}</div>
                  <div className="text-[13px] text-gym-secondary">{t('fit.review_trainer_videos_before_publishing', 'Review trainer videos before publishing')}</div>
                </div>
                <input type="checkbox" checked={p.settings.require_approval} onChange={(e) => p.setSettings({ ...p.settings, require_approval: e.target.checked })} className="w-4 h-4 rounded border-gym text-gym-red cursor-pointer" />
              </div>
              <div className="pt-4 border-t border-gym flex items-center justify-end gap-3">
                <button type="button" onClick={() => p.setShowSettingsModal(false)} className="px-4 py-2 rounded-xl border border-gym text-xs font-bold text-gym-secondary hover:text-gym-primary">{t('fit.cancel', 'Cancel')}</button>
                <button type="submit" disabled={p.isSubmitting} className="px-5 py-2 rounded-xl bg-gym-red hover:bg-gym-red-hover text-white text-xs font-bold shadow-[var(--ak-shadow-card)] disabled:opacity-50">
                  {p.isSubmitting ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
