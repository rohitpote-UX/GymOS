import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { EmptyState, ListRow, SearchBox, Sheet, SkeletonRow, StepHeader } from '../../components/ui';
import { localName, mealTitle, type NamedFood } from '../../lib/foodName';

export interface PlanMealItem extends NamedFood {
  food_id?: number | null;
  quantity?: string;
  calories?: number;
}

export interface PlanMeal {
  slot?: string;
  slot_title?: string;
  slot_name?: string;
  items?: PlanMealItem[];
}

interface FoodRow extends NamedFood {
  id: number;
  household_unit?: string | null;
  calories: number;
  protein_g: number;
}

interface Props {
  open: boolean;
  planId: number;
  preference: string;
  meal: PlanMeal | null;
  mealIndex: number;
  onClose: () => void;
  onSwapped: () => void;
}

/** Tap a meal → pick the food → pick a similar one. The server keeps calories about the same. */
export function SwapFoodSheet({ open, planId, preference, meal, mealIndex, onClose, onSwapped }: Props) {
  const { t } = useTranslation();
  const items = meal?.items || [];
  const [itemIndex, setItemIndex] = useState<number | null>(null);
  const [similar, setSimilar] = useState<FoodRow[]>([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<FoodRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setItemIndex(items.length === 1 ? 0 : null);
    setSearch('');
    setResults([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mealIndex]);

  const item = itemIndex !== null ? (items[itemIndex] ?? null) : null;

  useEffect(() => {
    setSimilar([]);
    if (!item?.food_id) return;
    setLoading(true);
    api
      .get<{ foods: FoodRow[] }>(`/foods/${item.food_id}/similar`, { params: { preference } })
      .then((res) => setSimilar(res.data.foods || []))
      .catch(() => setSimilar([]))
      .finally(() => setLoading(false));
  }, [item?.food_id, preference]);

  useEffect(() => {
    if (search.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get<{ foods: FoodRow[] }>('/foods', { params: { search: search.trim() } })
        .then((res) => setResults((res.data.foods || []).slice(0, 10)))
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const swap = async (food: FoodRow) => {
    if (itemIndex === null) return;
    setBusyId(food.id);
    try {
      await api.post(`/diet-plans/${planId}/swap-item`, { meal_index: mealIndex, item_index: itemIndex, food_id: food.id });
      toast.success(t('trainer.swapped_to', 'Changed to {{name}}', { name: localName(food) }));
      onSwapped();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const foodRow = (f: FoodRow) => (
    <ListRow
      key={f.id}
      divided
      title={localName(f)}
      subtitle={`${f.household_unit ? `${f.household_unit} · ` : ''}${Math.round(f.calories)} kcal · ${Math.round(f.protein_g)} g ${t('trainer.protein', 'protein')}`}
      disabled={busyId !== null}
      onClick={() => swap(f)}
      chevron
    />
  );

  return (
    <Sheet open={open} onClose={onClose} title={t('trainer.swap_food', 'Change a food')} subtitle={meal ? mealTitle(meal, t) : undefined}>
      {!item ? (
        <div className="-mx-1">
          {items.map((it, i) => (
            <ListRow
              key={i}
              divided
              title={localName(it)}
              subtitle={[it.quantity, it.calories ? `${it.calories} kcal` : null].filter(Boolean).join(' · ')}
              chevron
              onClick={() => setItemIndex(i)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {items.length > 1 && (
            <StepHeader step={2} total={2} title={localName(item)} onBack={() => setItemIndex(null)} />
          )}
          <p className="ak-small text-ak-muted">{t('trainer.swap_hint', 'Pick a food. The amount is set to keep calories about the same.')}</p>
          {loading ? (
            <SkeletonRow />
          ) : similar.length > 0 ? (
            <div className="-mx-1">{similar.map(foodRow)}</div>
          ) : (
            item.food_id && <EmptyState title={t('trainer.no_similar', 'No similar food found. Search below.')} />
          )}
          <SearchBox value={search} onChange={setSearch} placeholder={t('trainer.search_food', 'Search any food')} />
          {results.length > 0 && <div className="-mx-1">{results.map(foodRow)}</div>}
        </div>
      )}
    </Sheet>
  );
}
