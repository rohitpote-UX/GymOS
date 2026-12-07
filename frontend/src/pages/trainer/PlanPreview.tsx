import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { localName, mealTitle, type NamedFood } from '../../lib/foodName';

export interface WorkoutTpl {
  id: number;
  title: string;
  goal: string;
  difficulty: string;
  days_per_week: number;
  schedule:
    | Array<{ day_name?: string; is_rest_day?: boolean; exercises?: Array<{ name: string; sets: number; reps: string }> }>
    | Record<string, { day_name?: string; is_rest_day?: boolean; exercises?: Array<{ name: string; sets: number; reps: string }> }>;
}

export interface DietTpl {
  id: number;
  title: string;
  dietary_preference: string;
  is_budget?: boolean;
  target_calories: number;
  target_protein_g: number;
  meals: Array<{ slot?: string; slot_title?: string; slot_name?: string; time?: string; items?: Array<NamedFood & { quantity?: string }> }>;
}

export interface Suggestion {
  workout: { template: WorkoutTpl; exact: boolean } | null;
  workout_options: WorkoutTpl[];
  diet: { template: DietTpl; exact: boolean } | null;
  diet_options: DietTpl[];
}

interface CardShellProps {
  title: string;
  emptyText: string;
  hasTemplate: boolean;
  exact: boolean;
  options: Array<{ id: number; title: string }>;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onEdit?: () => void;
  children: React.ReactNode;
}

function PreviewCard({ title, emptyText, hasTemplate, exact, options, selectedId, onSelect, onEdit, children }: CardShellProps) {
  const { t } = useTranslation();
  return (
    <Card variant="surface" padding="sm" className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <span className="ak-body font-bold text-ak-ink">{hasTemplate ? title : emptyText}</span>
        {hasTemplate && onEdit && (
          <button type="button" onClick={onEdit} className="ak-caption font-medium text-ak-red underline cursor-pointer shrink-0">
            {t('trainer.edit_first', 'Edit first')}
          </button>
        )}
      </div>
      {hasTemplate && !exact && (
        <p className="ak-tiny text-ak-amber">{t('trainer.closest_match', 'Closest safe match. Check it suits the member.')}</p>
      )}
      {options.length > 1 && (
        <p className="ak-small text-ak-muted">
          {t('trainer.also_fits', 'Also fits:')}{' '}
          {options
            .filter((o) => o.id !== selectedId)
            .map((o, i) => (
              <span key={o.id}>
                {i > 0 && ', '}
                <button type="button" onClick={() => onSelect(o.id)} className="text-ak-ink-2 underline cursor-pointer">
                  {o.title}
                </button>
              </span>
            ))}
        </p>
      )}
      {children}
    </Card>
  );
}

export function WorkoutPreview({
  suggestion,
  selected,
  onSelect,
  onEdit,
}: {
  suggestion: Suggestion;
  selected: WorkoutTpl | null;
  onSelect: (id: number) => void;
  onEdit?: () => void;
}) {
  const { t } = useTranslation();
  const days = selected ? Object.values(selected.schedule || {}).filter((d) => !d.is_rest_day && (d.exercises?.length || 0) > 0) : [];
  return (
    <PreviewCard
      title={selected?.title || ''}
      emptyText={t('trainer.no_workout_template', 'No safe workout found for this goal and level')}
      hasTemplate={!!selected}
      exact={!!selected && suggestion.workout?.template.id === selected.id && suggestion.workout.exact}
      options={suggestion.workout_options}
      selectedId={selected?.id ?? null}
      onSelect={onSelect}
      onEdit={onEdit}
    >
      {days.length > 0 && (
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {days.map((d, i) => (
            <p key={i} className="ak-small text-ak-ink-2">
              <span className="font-semibold">{d.day_name}: </span>
              {(d.exercises || []).map((ex) => `${ex.name} ${ex.sets}×${ex.reps}`).join(', ')}
            </p>
          ))}
        </div>
      )}
    </PreviewCard>
  );
}

export function DietPreview({
  suggestion,
  selected,
  onSelect,
  onEdit,
}: {
  suggestion: Suggestion;
  selected: DietTpl | null;
  onSelect: (id: number) => void;
  onEdit?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PreviewCard
      title={selected?.title || ''}
      emptyText={t('trainer.no_diet_template', 'No diet found for this food preference')}
      hasTemplate={!!selected}
      exact={!!selected && suggestion.diet?.template.id === selected.id && suggestion.diet.exact}
      options={suggestion.diet_options}
      selectedId={selected?.id ?? null}
      onSelect={onSelect}
      onEdit={onEdit}
    >
      {selected && (
        <div className="space-y-1 max-h-44 overflow-y-auto">
          {(selected.meals || []).map((m, i) => (
            <p key={i} className="ak-small text-ak-ink-2">
              <span className="font-semibold">{mealTitle(m, t)}: </span>
              {(m.items || []).map((it) => `${localName(it)}${it.quantity ? ` (${it.quantity})` : ''}`).join(', ')}
            </p>
          ))}
          <p className="ak-tiny text-ak-muted pt-1">
            {t('trainer.diet_totals', '~{{kcal}} kcal · {{protein}} g protein (approx)', {
              kcal: selected.target_calories,
              protein: selected.target_protein_g,
            })}
          </p>
        </div>
      )}
    </PreviewCard>
  );
}
