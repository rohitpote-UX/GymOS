import React from 'react';
import { CheckCircle2, Dumbbell, Eye, Play, PlayCircle, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import type { GymExerciseItem } from './types';

interface Props {
  loading: boolean;
  exercises: GymExerciseItem[];
  onWatch: (ex: GymExerciseItem) => void;
  onUploadModal: (ex: GymExerciseItem) => void;
  onRestoreDefault: (ex: GymExerciseItem) => void;
}

export const ExerciseCards: React.FC<Props> = ({
  loading,
  exercises,
  onWatch,
  onUploadModal,
  onRestoreDefault,
}) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-sm font-semibold text-gym-secondary">
        <RefreshCw className="w-5 h-5 animate-spin mr-2 text-gym-red" />
        Loading exercises & tutorial videos...
      </div>
    );
  }

  if (exercises.length === 0) {
    return (
      <div className="bg-gym-card border border-gym rounded-2xl p-12 text-center">
        <Dumbbell className="w-10 h-10 text-gym-secondary mx-auto mb-3 opacity-40" />
        <h3 className="text-base font-bold text-gym-primary">No exercises matching criteria</h3>
        <p className="text-xs text-gym-secondary mt-1">Try switching tabs or adjusting search terms</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {exercises.map((exercise) => {
        const vInfo = exercise.resolved_video;
        const hasVideo = vInfo.has_playable_video;
        const isGymCustom = vInfo.source_indicator === 'gym_custom';

        return (
          <div
            key={exercise.id}
            className={`bg-gym-card border rounded-2xl overflow-hidden transition-all flex flex-col justify-between shadow-xs group ${
              isGymCustom ? 'border-gym-red/50 shadow-gym-red/10' : 'border-gym hover:border-gym-red/40'
            }`}
          >
            <div>
              <div className="relative aspect-video bg-neutral-900 overflow-hidden flex items-center justify-center">
                {vInfo.thumbnail_url || exercise.thumbnail_url ? (
                  <img
                    src={vInfo.thumbnail_url || exercise.thumbnail_url}
                    alt={exercise.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-neutral-600">
                    <Dumbbell className="w-8 h-8 mb-1" />
                    <span className="text-[10px] font-bold">Instructions Fallback</span>
                  </div>
                )}

                {hasVideo && (
                  <button
                    onClick={() => onWatch(exercise)}
                    className={`absolute inset-0 m-auto w-12 h-12 rounded-full flex items-center justify-center shadow-[var(--ak-shadow-float)] transition-transform hover:scale-110 cursor-pointer ${
                      isGymCustom ? 'bg-gym-red text-white' : 'bg-black/75 hover:bg-gym-red text-white backdrop-blur-xs'
                    }`}
                    title="Watch demonstration"
                  >
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </button>
                )}

                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-black/80 text-white backdrop-blur-xs">
                    {exercise.code || 'EX-FIT'}
                  </span>
                  {isGymCustom ? (
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold bg-gym-red text-white shadow-[var(--ak-shadow-card)] flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Gym Video
                    </span>
                  ) : hasVideo ? (
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold bg-neutral-800 text-neutral-200 border border-neutral-700 backdrop-blur-xs">
                      Platform Tutorial
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-600/90 text-white backdrop-blur-xs">
                      Instructions Only
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 space-y-2">
                <div>
                  <h3 className="text-sm font-bold text-gym-primary group-hover:text-gym-red transition-colors">
                    {exercise.name}
                  </h3>
                  {(exercise.name_mr || exercise.name_hi) && (
                    <div className="text-[11px] text-gym-secondary mt-0.5 flex items-center gap-2">
                      {exercise.name_mr && <span>मराठी: {exercise.name_mr}</span>}
                      {exercise.name_hi && <span>• हिंदी: {exercise.name_hi}</span>}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                  <span className="px-2 py-0.5 rounded-md bg-gym-base border border-gym text-gym-primary capitalize">
                    {exercise.category}
                  </span>
                  {exercise.equipment_required && (
                    <span className="px-2 py-0.5 rounded-md bg-gym-base border border-gym text-gym-secondary capitalize">
                      {exercise.equipment_required}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold ${
                      exercise.difficulty_level === 'beginner'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : exercise.difficulty_level === 'intermediate'
                        ? 'bg-amber-500/10 text-amber-600'
                        : 'bg-rose-500/10 text-rose-600'
                    }`}
                  >
                    {exercise.difficulty_level}
                  </span>
                </div>

                {hasVideo && vInfo.title && (
                  <div className="pt-2 border-t border-gym text-[11px] text-gym-secondary flex items-center justify-between">
                    <span className="truncate font-medium">{vInfo.title}</span>
                    {vInfo.creator_name && <span className="text-[10px] opacity-75 shrink-0 ml-2">by {vInfo.creator_name}</span>}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 bg-gym-base/50 border-t border-gym flex items-center justify-between gap-2">
              {hasVideo ? (
                <button
                  onClick={() => onWatch(exercise)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-gym-card border border-gym hover:border-gym-red text-xs font-bold text-gym-primary transition-all cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-gym-red" />
                  <span>Watch Tutorial</span>
                </button>
              ) : (
                <button
                  onClick={() => onWatch(exercise)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-gym-card border border-gym text-xs font-bold text-gym-secondary hover:text-gym-primary"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Technique</span>
                </button>
              )}

              <button
                onClick={() => onUploadModal(exercise)}
                className={`flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isGymCustom
                    ? 'border border-gym text-gym-primary hover:border-gym-red bg-gym-card'
                    : 'bg-gym-red-subtle text-gym-red hover:bg-gym-red hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isGymCustom ? 'Change Video' : '+ Gym Video'}</span>
              </button>

              {exercise.is_overridden && (
                <button
                  onClick={() => onRestoreDefault(exercise)}
                  className="p-1.5 rounded-lg border border-gym hover:border-amber-500 text-gym-secondary hover:text-amber-500 transition-all cursor-pointer bg-gym-card"
                  title="Restore Platform Default Tutorial"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
