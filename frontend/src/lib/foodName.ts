import i18n from 'i18next';

export interface NamedFood {
  name?: string | null;
  food_name?: string | null;
  name_hi?: string | null;
  name_mr?: string | null;
}

/** Food or exercise name in the app language (Hindi / Marathi when we have it, else English). */
export function localName(item: NamedFood, lang: string = i18n.language || 'en'): string {
  const base = item.food_name || item.name || '';
  if (lang.startsWith('mr') && item.name_mr) return item.name_mr;
  if (lang.startsWith('hi') && item.name_hi) return item.name_hi;
  return base;
}

const MEAL_SLOTS = ['breakfast', 'mid_morning', 'lunch', 'evening', 'dinner', 'pre_workout', 'post_workout'] as const;

/** Meal heading in the app language for the standard slots; custom slots keep the trainer's own title. */
export function mealTitle(
  meal: { slot?: string | null; slot_title?: string | null; slot_name?: string | null },
  t: (key: string, fallback: string) => string
): string {
  const title = meal.slot_name || meal.slot_title || meal.slot || '';
  const slot = (meal.slot || '') as (typeof MEAL_SLOTS)[number];
  return MEAL_SLOTS.includes(slot) ? t(`meals.${slot}`, title) : title;
}
