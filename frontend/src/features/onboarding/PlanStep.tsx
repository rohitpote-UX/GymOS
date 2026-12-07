import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";

export interface DraftPlan {
  key: string;
  days: number;
  price: number;
  on: boolean;
}

/** The ready-made set most Indian gyms use. Prices are only a starting point. */
export const READY_PLANS: DraftPlan[] = [
  { key: "m1", days: 30, price: 1000, on: true },
  { key: "m3", days: 90, price: 2700, on: true },
  { key: "m6", days: 180, price: 5000, on: true },
  { key: "m12", days: 365, price: 9000, on: true },
];

export function usePlanName() {
  const { t } = useTranslation();
  return (key: string) =>
    ({
      m1: t("setup.plan.m1", "1 month"),
      m3: t("setup.plan.m3", "3 months"),
      m6: t("setup.plan.m6", "6 months"),
      m12: t("setup.plan.m12", "1 year"),
    })[key] ?? key;
}

interface Props {
  plans: DraftPlan[];
  existing: Array<{ id: number; name: string; price: number }>;
  onChange: (plans: DraftPlan[]) => void;
}

/** Step 2: tap to keep a plan, type to change its price. */
export function PlanStep({ plans, existing, onChange }: Props) {
  const { t } = useTranslation();
  const name = usePlanName();
  const set = (key: string, patch: Partial<DraftPlan>) =>
    onChange(plans.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  if (existing.length > 0) {
    return (
      <div className="space-y-2">
        <p className="ak-body text-ak-muted">
          {t(
            "setup.plansExist",
            "You already have these plans. You can change them later in Settings.",
          )}
        </p>
        <ul className="divide-y divide-ak-line rounded-2xl border border-ak-line bg-ak-surface">
          {existing.map((p) => (
            <li
              key={p.id}
              className="flex justify-between gap-3 px-4 py-3 ak-body text-ak-ink"
            >
              <span className="truncate">{p.name}</span>
              <span className="tabular-nums">₹{p.price}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="ak-body text-ak-muted">
        {t(
          "setup.plansHelp",
          "Tap to keep or drop a plan. Change the fee if yours is different.",
        )}
      </p>
      {plans.map((p) => (
        <div
          key={p.key}
          className={`flex items-center gap-3 rounded-2xl border p-3 ${p.on ? "border-ak-red bg-ak-surface" : "border-ak-line bg-ak-sunken"}`}
        >
          <button
            type="button"
            aria-pressed={p.on}
            onClick={() => set(p.key, { on: !p.on })}
            className="flex items-center gap-3 flex-1 min-w-0 min-h-11 text-left"
          >
            <span
              className={`w-7 h-7 rounded-full grid place-items-center border ${p.on ? "bg-ak-red-solid border-ak-red text-ak-chalk" : "border-ak-line-strong"}`}
            >
              {p.on && <Check className="w-4 h-4" aria-hidden />}
            </span>
            <span
              className={`ak-body font-semibold ${p.on ? "text-ak-ink" : "text-ak-muted"}`}
            >
              {name(p.key)}
            </span>
          </button>
          <label className="flex items-center gap-1 shrink-0">
            <span className="ak-body text-ak-muted">₹</span>
            <span className="sr-only">
              {t("setup.feeFor", "Fee for {{plan}}", { plan: name(p.key) })}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={p.price}
              disabled={!p.on}
              onChange={(e) =>
                set(p.key, { price: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-24 h-11 px-2 rounded-xl bg-ak-sunken border border-ak-line ak-body text-ak-ink tabular-nums text-right focus:outline-none focus:border-ak-red disabled:opacity-50"
            />
          </label>
        </div>
      ))}
    </div>
  );
}
