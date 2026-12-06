export interface ResolvedVideoInfo {
  has_playable_video: boolean;
  source_indicator: 'gym_custom' | 'platform_global' | 'instructions_only';
  source_label: string;
  is_override: boolean;
  video_id?: string;
  title?: string;
  provider?: string;
  embed_url?: string;
  video_url?: string;
  thumbnail_url?: string;
  duration_seconds?: number;
  creator_name?: string;
  attribution_text?: string;
  rights_status?: string;
  instructions?: string;
  safety_notes?: string;
  common_mistakes?: string;
}

export interface GymExerciseItem {
  id: number;
  name: string;
  name_mr?: string;
  name_hi?: string;
  code: string;
  category: string;
  target_muscle_group?: string;
  exercise_type: string;
  equipment_required?: string;
  difficulty_level: string;
  instructions?: string;
  safety_notes?: string;
  thumbnail_url?: string;
  resolved_video: ResolvedVideoInfo;
  is_overridden: boolean;
  has_gym_custom_video: boolean;
  override_info?: {
    id: number;
    is_active: boolean;
    video_title?: string;
    video_provider?: string;
  } | null;
}

export interface GymVideoSettings {
  allow_trainer_uploads: boolean;
  enable_member_library: boolean;
  require_approval: boolean;
}
