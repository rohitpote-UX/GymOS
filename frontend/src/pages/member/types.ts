export type MemberTabId = 'today' | 'pass' | 'progress' | 'pay' | 'more';

export interface BootstrapProfile {
  id: number;
  name: string;
  first_name: string;
  photo_url?: string | null;
  member_code: string;
  status: string;
  plan?: string | null;
  end_date?: string | null;
  days_left: number;
  valid_today: boolean;
  due: number;
  due_breakdown: {
    membership: number;
    store: number;
    total: number;
  };
  app_consent_at?: string | null;
  branch_name?: string | null;
  gym_name?: string | null;
  gym_phone?: string | null;
  upi_id?: string | null;
  upi_payee_name?: string | null;
  receipt_footer?: string | null;
}

export interface ExerciseItem {
  exercise_id?: number;
  name: string;
  sets: number;
  reps: string;
  target_weight_kg?: number;
  rest_seconds?: number;
  notes?: string;
  video_url?: string;
  has_playable_video?: boolean;
  video_source?: string;
  video_source_label?: string;
  video_thumbnail?: string;
  video_info?: {
    embed_url?: string;
    instructions?: string;
    safety_notes?: string;
  };
}

export interface ActiveExerciseVideo {
  name: string;
  video_url?: string;
  has_playable_video?: boolean;
  video_source?: string;
  video_source_label?: string;
  instructions?: string;
  safety_notes?: string;
}

export interface TodayWorkoutData {
  plan_id: number;
  plan_title: string;
  goal: string;
  difficulty: string;
  day_name: string;
  duration_minutes?: number;
  is_rest_day: boolean;
  exercises: ExerciseItem[];
  coach_notes?: string;
  status: string;
  session?: {
    id: number;
    status: string;
    duration_minutes?: number;
    rating?: number;
    notes?: string;
    set_logs?: Array<{
      exercise_name: string;
      set_number: number;
      reps: number;
      weight_kg: number;
      completed: boolean;
    }>;
  };
}

export interface DietMealSlot {
  slot: string;
  slot_title: string;
  time: string;
  is_completed: boolean;
  completed_at?: string;
  items: Array<{
    food_name: string;
    name_hi?: string | null;
    name_mr?: string | null;
    quantity: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
}

export interface TodayDietData {
  plan_id: number;
  title: string;
  goal: string;
  dietary_preference: string;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  completed_meals_count: number;
  total_meals_count: number;
  completion_percent: number;
  meals: DietMealSlot[];
}

export interface WaterTrackingData {
  target_ml: number;
  consumed_ml: number;
  percent: number;
}

export interface AssignedTrainerData {
  id: number;
  name: string;
  phone?: string | null;
  specialization?: string;
  avatar_url?: string | null;
  whatsapp_url?: string;
  call_url?: string;
}

export interface BootstrapPayload {
  profile: BootstrapProfile;
  today: {
    today_date: string;
    day_of_week: string;
    today_workout: TodayWorkoutData | null;
    today_diet: TodayDietData | null;
    water: WaterTrackingData;
    trainer: AssignedTrainerData | null;
    attendance_summary: {
      month_visits: number;
      streak_days: number;
    };
  };
  streak: number;
  week_visits: number;
  week_target: number;
}

export interface AttendanceStats {
  streak_days: number;
  total_visits_this_month: number;
  last_check_in?: string;
  visited_dates?: string[];
  recent_logs: Array<{
    id: number;
    check_in_at: string;
    check_out_at?: string;
    branch_name: string;
  }>;
}

export interface PaymentRecord {
  id: number;
  receipt_number: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  status: string;
}

export interface MemberInvoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  original_amount: number;
  discount_amount: number;
  tax_amount: number;
  final_amount: number;
  paid_amount: number;
  balance_due: number;
  status: string;
  effective_status?: string;
  notes?: string;
  branch?: { id: number; name: string };
  membership?: { plan?: { id: number; name: string } };
  allocations?: Array<{
    id: number;
    amount: number;
    payment?: { receipt_number: string; payment_date: string; payment_method: string };
  }>;
}

export interface ProgressLogItem {
  id: number;
  log_date: string;
  weight_kg?: number;
  body_fat_percent?: number;
  chest_cm?: number;
  waist_cm?: number;
  hips_cm?: number;
  arms_cm?: number;
  thighs_cm?: number;
  notes?: string;
}

export interface MembershipPlanOption {
  id: number;
  name: string;
  price: number;
}
