import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Check, X } from "lucide-react";
import { Button, Tabs } from "../../components/ui";
import { formatDate, money } from "../../lib/formatters";
import type { CheckResult, CheckedRow } from "./api";
import { SELECT_CLASS } from "./MapStep";

type Filter = "all" | "problems" | "ready";

interface Props {
  result: CheckResult;
  planMap: Record<string, number>;
  busy: boolean;
  progress: string | null;
  onPlanMap: (m: Record<string, number>) => void;
  onRecheck: () => void;
  onBack: () => void;
  onImport: () => void;
}

const PAGE = 100;

/** Step 3: every row, green when ready, red with a plain reason when not. */
export function PreviewStep({
  result,
  planMap,
  busy,
  progress,
  onPlanMap,
  onRecheck,
  onBack,
  onImport,
}: Props) {
  const { t } = useTranslation();
  const { counts } = result;
  const problems = counts.error + counts.skip;
  const [filter, setFilter] = useState<Filter>(problems ? "problems" : "all");
  // After a re-check, open the tab that has rows in it.
  useEffect(() => setFilter(problems ? "problems" : "all"), [result, problems]);
  const [shown, setShown] = useState(PAGE);
  const rows = useMemo(
    () =>
      result.rows.filter(
        (r) =>
          filter === "all" ||
          (filter === "ready" ? r.status === "ok" : r.status !== "ok"),
      ),
    [result.rows, filter],
  );
  const mapChanged = result.unknown_plans.some((p) => planMap[p]);

  return (
    <section className="space-y-3">
      <div className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3">
        <h2 className="ak-title text-ak-ink">
          {t("imp.previewTitle", "Check before adding")}
        </h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Count
            n={counts.ok}
            label={t("imp.ready", "Ready")}
            tone="text-ak-green bg-ak-green-tint"
          />
          <Count
            n={counts.skip}
            label={t("imp.already", "Already added")}
            tone="text-ak-amber bg-ak-amber-tint"
          />
          <Count
            n={counts.error}
            label={t("imp.needFix", "Need fixing")}
            tone="text-ak-danger bg-ak-danger-tint"
          />
        </div>
        {counts.error > 0 && (
          <p className="ak-small text-ak-muted">
            {t(
              "imp.fixHint",
              "Rows with a problem are left out. Fix them in your sheet and import again later — added members are not repeated.",
            )}
          </p>
        )}
      </div>

      {result.unknown_plans.length > 0 && (
        <div className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3">
          <div>
            <h3 className="ak-body font-semibold text-ak-ink">
              {t("imp.unknownPlans", "Which plan is this?")}
            </h3>
            <p className="ak-small text-ak-muted">
              {t(
                "imp.unknownHelp",
                "These plan names are not in your price list. Pick the matching plan.",
              )}
            </p>
          </div>
          {result.unknown_plans.map((p) => (
            <label
              key={p}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3"
            >
              <span className="ak-body text-ak-ink truncate">“{p}”</span>
              <select
                className={SELECT_CLASS}
                value={planMap[p] ?? ""}
                onChange={(e) =>
                  onPlanMap({ ...planMap, [p]: Number(e.target.value) })
                }
              >
                <option value="">{t("imp.pickPlan", "Pick a plan")}</option>
                {result.plans.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name} · {money(pl.price)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Button
            variant="secondary"
            fullWidth
            disabled={!mapChanged || busy}
            onClick={onRecheck}
          >
            {t("imp.recheck", "Check again")}
          </Button>
        </div>
      )}

      <Tabs<Filter>
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setShown(PAGE);
        }}
        items={[
          {
            value: "problems",
            label: t("imp.tabProblems", "Problems"),
            count: problems,
          },
          { value: "ready", label: t("imp.ready", "Ready"), count: counts.ok },
          {
            value: "all",
            label: t("imp.tabAll", "All"),
            count: result.rows.length,
          },
        ]}
      />

      <ul className="space-y-2">
        {rows.slice(0, shown).map((r) => (
          <RowCard key={r.row} r={r} />
        ))}
        {rows.length === 0 && (
          <li className="ak-body text-ak-muted text-center py-6">
            {t("imp.nothingHere", "Nothing here")}
          </li>
        )}
      </ul>
      {rows.length > shown && (
        <Button
          variant="ghost"
          fullWidth
          onClick={() => setShown(shown + PAGE)}
        >
          {t("imp.showMore", "Show {{n}} more", {
            n: Math.min(PAGE, rows.length - shown),
          })}
        </Button>
      )}

      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-ak-bg border-t border-ak-line flex gap-2">
        <Button
          variant="secondary"
          onClick={onBack}
          disabled={busy}
          className="shrink-0 whitespace-nowrap"
        >
          {t("common.back", "Back")}
        </Button>
        <Button
          fullWidth
          loading={busy}
          disabled={counts.ok === 0}
          onClick={onImport}
        >
          {progress ??
            t("imp.addN", "Add {{count}} members", { count: counts.ok })}
        </Button>
      </div>
    </section>
  );
}

function Count({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className={`rounded-xl py-2 px-1 ${tone}`}>
      <div className="ak-title tabular-nums">{n}</div>
      <div className="ak-tiny font-semibold">{label}</div>
    </div>
  );
}

function RowCard({ r }: { r: CheckedRow }) {
  const { t } = useTranslation();
  const ok = r.status === "ok";
  const skip = r.status === "skip";
  const edge = ok
    ? "border-l-ak-green"
    : skip
      ? "border-l-ak-amber"
      : "border-l-ak-danger";
  const Icon = ok ? Check : skip ? AlertTriangle : X;
  const iconTone = ok
    ? "text-ak-green"
    : skip
      ? "text-ak-amber"
      : "text-ak-danger";
  return (
    <li
      className={`rounded-xl bg-ak-surface border border-ak-line border-l-4 ${edge} p-3`}
    >
      <div className="flex items-start gap-2">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconTone}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="ak-body font-semibold text-ak-ink truncate">
              {r.name || t("imp.noName", "(no name)")}
            </p>
            <span className="ak-tiny text-ak-muted tabular-nums shrink-0">
              {t("imp.rowN", "Row {{n}}", { n: r.row })}
            </span>
          </div>
          <p className="ak-small text-ak-muted tabular-nums">
            {[
              r.phone,
              r.plan_name,
              r.start && formatDate(r.start),
              r.end && `→ ${formatDate(r.end)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {ok && r.fee !== null && (
            <p className="ak-small tabular-nums text-ak-ink">
              {t("imp.paidLine", "Paid {{paid}}", { paid: money(r.paid) })}
              {r.due > 0 && (
                <span className="text-ak-red font-semibold">
                  {" "}
                  · {t("imp.dueLine", "Baaki {{due}}", { due: money(r.due) })}
                </span>
              )}
            </p>
          )}
          {r.errors.map((c) => (
            <p
              key={c}
              className={`ak-small font-semibold ${skip ? "text-ak-amber" : "text-ak-danger"}`}
            >
              {t(`imp.err.${c}`, c)}
            </p>
          ))}
          {r.warnings.map((c) => (
            <p key={c} className="ak-small text-ak-muted">
              {t(`imp.warn.${c}`, c)}
            </p>
          ))}
        </div>
      </div>
    </li>
  );
}
