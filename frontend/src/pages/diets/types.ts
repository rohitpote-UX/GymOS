export interface FoodItem {
  id?: number;
  name: string;
  name_mr?: string;
  name_hi?: string;
  serving_size?: string;
  household_unit?: string;
  category?: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  dietary_preference?: string;
  dietary_tags?: string[];
}

/** Server keeps both old and new field names (see backend MealFormat). */
export interface MealSlotItem {
  food_name: string;
  name?: string;
  name_hi?: string | null;
  name_mr?: string | null;
  food_id?: number | null;
  amount?: number | null;
  unit?: string | null;
  quantity: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealSlot {
  slot?: string;
  slot_title?: string;
  slot_name: string;
  time_hint: string;
  items: MealSlotItem[];
}

export interface DietPlan {
  id: number;
  member_id: number;
  trainer_id: number;
  title: string;
  goal: string;
  dietary_preference: 'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian';
  food_allergies?: string;
  food_preferences?: string;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  meals: MealSlot[];
  status: 'draft' | 'active' | 'paused' | 'completed' | 'archived';
  version: number;
  parent_plan_id?: number;
  start_date: string;
  end_date: string;
  notes?: string;
  member?: {
    id: number;
    first_name: string;
    last_name: string;
    phone: string;
    member_code: string;
  };
  trainer?: {
    id: number;
    name: string;
  };
}

export interface DietTemplateItem {
  id: number;
  slug?: string;
  title: string;
  title_mr?: string;
  title_hi?: string;
  description: string;
  goal: string;
  dietary_preference: string;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  meals: MealSlot[];
}

export interface MemberOption {
  id: number;
  first_name: string;
  last_name: string;
  phone: string;
  member_code: string;
}

export const DEFAULT_SLOTS: MealSlot[] = [
  { slot_name: 'Breakfast', time_hint: '08:30 AM', items: [] },
  { slot_name: 'Mid-Morning Snack', time_hint: '11:00 AM', items: [] },
  { slot_name: 'Lunch', time_hint: '01:30 PM', items: [] },
  { slot_name: 'Evening Snack', time_hint: '05:00 PM', items: [] },
  { slot_name: 'Dinner', time_hint: '08:30 PM', items: [] },
];
