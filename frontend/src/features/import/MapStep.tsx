import { useTranslation } from "react-i18next";
import { Button } from "../../components/ui";
import { FIELDS, type FieldKey, type Mapping } from "./parse";

export const SELECT_CLASS =
  "h-11 w-full min-w-0 px-3 rounded-xl bg-ak-sunken border border-ak-line ak-body text-ak-ink focus:outline-none focus:border-ak-red";

interface Props {
  grid: string[][];
  mapping: Mapping;
  hasHeader: boolean;
  busy: boolean;
  progress: string | null;
  onMapping: (m: Mapping) => void;
  onHeader: (v: boolean) => void;
  onBack: () => void;
  onCheck: () => void;
}

/** Step 2: which column holds what. Auto-filled; the owner can correct it. */
export function MapStep({
  grid,
  mapping,
  hasHeader,
  busy,
  progress,
  onMapping,
  onHeader,
  onBack,
  onCheck,
}: Props) {
  const { t } = useTranslation();
  const width = Math.max(0, ...grid.slice(0, 20).map((r) => r.length));
  const head = grid[0] ?? [];
  const example = grid[hasHeader ? 1 : 0] ?? [];
  const count = grid.length - (hasHeader ? 1 : 0);
  const colLabel = (c: number) => {
    const name =
      hasHeader && head[c]
        ? head[c]
        : t("imp.column", "Column {{n}}", { n: c + 1 });
    const ex = example[c] ? ` — ${example[c]}` : "";
    return `${name}${ex}`.slice(0, 60);
  };
  const label: Record<FieldKey, string> = {
    name: t("imp.f.name", "Name"),
    phone: t("imp.f.phone", "Phone"),
    plan: t("imp.f.plan", "Plan"),
    start: t("imp.f.start", "Start date"),
    end: t("imp.f.end", "End date"),
    paid: t("imp.f.paid", "Fee paid"),
    due: t("imp.f.due", "Baaki (due)"),
  };
  const set = (f: FieldKey, v: string) =>
    onMapping({ ...mapping, [f]: v === "" ? null : Number(v) });

  return (
    <section className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3">
      <div>
        <h2 className="ak-title text-ak-ink">
          {t("imp.mapTitle", "Match the columns")}
        </h2>
        <p className="ak-small text-ak-muted mt-1">
          {t(
            "imp.mapHelp",
            "We guessed these. Change any that look wrong. Only name and phone are needed.",
          )}
        </p>
      </div>
      <label className="flex items-center gap-3 min-h-11 ak-body text-ak-ink">
        <input
          type="checkbox"
          className="w-5 h-5 accent-ak-red"
          checked={hasHeader}
          onChange={(e) => onHeader(e.target.checked)}
        />
        {t("imp.firstIsHeading", "First row is the heading")}
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f} className="block min-w-0">
            <span className="ak-small font-semibold text-ak-ink">
              {label[f]}
              {(f === "name" || f === "phone") && (
                <span className="text-ak-red"> *</span>
              )}
            </span>
            <select
              className={`${SELECT_CLASS} mt-1`}
              value={mapping[f] ?? ""}
              onChange={(e) => set(f, e.target.value)}
            >
              <option value="">{t("imp.notInFile", "Not in my file")}</option>
              {Array.from({ length: width }, (_, c) => (
                <option key={c} value={c}>
                  {colLabel(c)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="ak-small text-ak-muted tabular-nums">
        {t("imp.rowsFound", "{{count}} rows found", { count })}
      </p>
      <div className="flex gap-2">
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
          disabled={
            mapping.name === null || mapping.phone === null || count < 1
          }
          onClick={onCheck}
        >
          {progress ?? t("imp.checkRows", "Check rows")}
        </Button>
      </div>
    </section>
  );
}
