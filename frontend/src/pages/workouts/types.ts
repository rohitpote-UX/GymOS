export interface ExerciseItem {
  exercise_id?: number;
  name: string;
  name_mr?: string;
  name_hi?: string;
  target_muscle?: string;
  sets: number;
  reps: string;
  target_weight_kg?: number;
  rest_seconds?: number;
  notes?: string;
}

export interface DaySchedule {
  day_name: string;
  is_rest_day: boolean;
  exercises: ExerciseItem[];
}

export interface WorkoutPlan {
  id: number;
  member_id: number;
  trainer_id: number;
  title: string;
  goal: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  status: 'draft' | 'active' | 'paused' | 'completed' | 'archived';
  days_per_week: number;
  version: number;
  parent_plan_id?: number;
  start_date: string;
  end_date: string;
  notes?: string;
  schedule: Record<string, DaySchedule>;
  member?: {
    id: number;
    first_name: string;
    last_name: string;
    phone: string;
    member_code: string;
    avatar_url?: string;
  };
  trainer?: {
    id: number;
    name: string;
    specialization?: string;
  };
  created_at: string;
}

export interface ExerciseLibraryItem {
  id: number;
  name: string;
  name_mr?: string;
  name_hi?: string;
  target_muscle: string;
  equipment: string;
  difficulty: string;
  instructions?: string;
  common_mistakes?: string;
  safety_notes?: string;
}

export interface WorkoutTemplateItem {
  id: number;
  slug?: string;
  title: string;
  title_mr?: string;
  title_hi?: string;
  description: string;
  goal: string;
  difficulty: string;
  days_per_week: number;
  schedule: Record<string, DaySchedule>;
}

export interface MemberOption {
  id: number;
  first_name: string;
  last_name: string;
  phone: string;
  member_code: string;
}

export const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export function defaultWorkoutSchedule(): Record<string, DaySchedule> {
  return {
    monday: { day_name: 'Monday - Push (Chest & Triceps)', is_rest_day: false, exercises: [] },
    tuesday: { day_name: 'Tuesday - Pull (Back & Biceps)', is_rest_day: false, exercises: [] },
    wednesday: { day_name: 'Wednesday - Active Recovery', is_rest_day: true, exercises: [] },
    thursday: { day_name: 'Thursday - Legs & Core', is_rest_day: false, exercises: [] },
    friday: { day_name: 'Friday - Shoulders & Arms', is_rest_day: false, exercises: [] },
    saturday: { day_name: 'Saturday - Conditioning / HIIT', is_rest_day: false, exercises: [] },
    sunday: { day_name: 'Sunday - Full Rest', is_rest_day: true, exercises: [] },
  };
}

