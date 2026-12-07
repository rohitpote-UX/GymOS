/** The simple goals a trainer picks from. The server maps each one to safe ready-made plans (/fitness/suggest). */
export type UiGoalKey = 'lose_fat' | 'gain_weight' | 'strength' | 'beginner' | 'women' | 'senior' | 'home';

export const UI_GOALS: Array<{ key: UiGoalKey; labelKey: string; fallback: string }> = [
  { key: 'lose_fat', labelKey: 'trainer.goal_lose_fat', fallback: 'Lose fat' },
  { key: 'gain_weight', labelKey: 'trainer.goal_gain_weight', fallback: 'Gain weight' },
  { key: 'strength', labelKey: 'trainer.goal_strength', fallback: 'Strength' },
  { key: 'beginner', labelKey: 'trainer.goal_beginner', fallback: 'Beginner' },
  { key: 'women', labelKey: 'trainer.goal_women', fallback: 'Women' },
  { key: 'senior', labelKey: 'trainer.goal_senior', fallback: 'Senior 50+' },
  { key: 'home', labelKey: 'trainer.goal_home', fallback: 'Home workout' },
];

export const DIET_PREFS = [
  { value: 'vegetarian', labelKey: 'trainer.pref_veg', fallback: 'Veg' },
  { value: 'eggetarian', labelKey: 'trainer.pref_egg', fallback: 'Egg' },
  { value: 'non_vegetarian', labelKey: 'trainer.pref_non_veg', fallback: 'Non-veg' },
  { value: 'jain', labelKey: 'trainer.pref_jain', fallback: 'Jain' },
] as const;

/** Workout levels. The server never suggests a plan harder than the level picked. */
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];
