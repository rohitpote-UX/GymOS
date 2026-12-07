import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Upload, Users } from "lucide-react";
import { errorMessage } from "../../api/client";
import { Button, EmptyState, PageHeader } from "../../components/ui";
import { toast } from "../../components/feedback/feedbackStore";
import { useAuth } from "../../context/AuthContext";
import {
  MAX_TOTAL,
  importRows,
  loadBatches,
  previewRows,
  type Batch,
  type CheckResult,
} from "./api";
import { MapStep } from "./MapStep";
import { detectColumns, parseGrid, toRows, type Mapping } from "./parse";
import { PasteStep } from "./PasteStep";
import { PreviewStep } from "./PreviewStep";
import { RecentImports, useUndo } from "./RecentImports";

type Step = "paste" | "map" | "preview" | "done";
const MANAGERS = ["gym_owner", "super_admin", "branch_manager"];

/** Bring members over from a paper/Excel register: paste → match columns → check → add. */
export default function ImportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const allowed = MANAGERS.includes(user?.role ?? "");
  const undo = useUndo();

  const [step, setStep] = useState<Step>("paste");
  const [text, setText] = useState("");
  const [grid, setGrid] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [planMap, setPlanMap] = useState<Record<string, number>>({});
  const [result, setResult] = useState<CheckResult | null>(null);
  const [done, setDone] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);

  const refreshBatches = useCallback(() => {
    if (allowed) loadBatches().then(setBatches, () => setBatches([]));
  }, [allowed]);
  useEffect(refreshBatches, [refreshBatches]);

  const rows = useMemo(
    () => (mapping ? toRows(grid, mapping, hasHeader) : []),
    [grid, mapping, hasHeader],
  );

  const goMap = () => {
    const g = parseGrid(text);
    if (g.length - 1 > MAX_TOTAL) {
      toast.error(
        t(
          "imp.tooMany",
          "Up to {{n}} rows at a time. Split the sheet and import in parts.",
          { n: MAX_TOTAL },
        ),
      );
      return;
    }
    const d = detectColumns(g);
    setGrid(g);
    setMapping(d.mapping);
    setHasHeader(d.hasHeader);
    setStep("map");
  };

  const step500 = (n: number) =>
    setProgress(
      t("imp.progress", "{{done}} of {{total}}…", {
        done: n,
        total: rows.length,
      }),
    );

  const check = async (map = planMap) => {
    setBusy(true);
    try {
      setResult(
        await previewRows(rows, map, rows.length > 500 ? step500 : undefined),
      );
      setStep("preview");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const runImport = async () => {
    setBusy(true);
    try {
      const res = await importRows(
        rows,
        planMap,
        rows.length > 500 ? step500 : undefined,
      );
      setDone(res);
      setStep("done");
      refreshBatches();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const restart = () => {
    setText("");
    setGrid([]);
    setMapping(null);
    setPlanMap({});
    setResult(null);
    setDone(null);
    setStep("paste");
  };

  if (!allowed) {
    return (
      <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4">
        <EmptyState
          title={t(
            "imp.noAccess",
            "Only the owner or manager can import members",
          )}
          description={t("imp.noAccessHelp", "Ask your gym owner to do this.")}
        />
      </div>
    );
  }

  const problems = done ? done.rows.filter((r) => r.status !== "ok") : [];

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto px-4 py-4 space-y-4 pb-10">
      <PageHeader
        title={t("imp.title", "Import members")}
        subtitle={t(
          "imp.subtitle",
          "Bring members from your register or Excel. Old fees are not counted in today’s collection.",
        )}
      />

      {step === "paste" && (
        <>
          <PasteStep text={text} onText={setText} onNext={goMap} />
          <RecentImports batches={batches} onChanged={refreshBatches} />
        </>
      )}

      {step === "map" && mapping && (
        <MapStep
          grid={grid}
          mapping={mapping}
          hasHeader={hasHeader}
          busy={busy}
          progress={progress}
          onMapping={setMapping}
          onHeader={setHasHeader}
          onBack={() => setStep("paste")}
          onCheck={() => void check()}
        />
      )}

      {step === "preview" && result && (
        <PreviewStep
          result={result}
          planMap={planMap}
          busy={busy}
          progress={progress}
          onPlanMap={setPlanMap}
          onRecheck={() => void check(planMap)}
          onBack={() => setStep("map")}
          onImport={() => void runImport()}
        />
      )}

      {step === "done" && done && (
        <section className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3 text-center">
          <Upload className="w-10 h-10 mx-auto text-ak-green" aria-hidden />
          <h2 className="ak-title text-ak-ink">
            {t("imp.doneTitle", "{{count}} members added", {
              count: done.created ?? 0,
            })}
          </h2>
          {problems.length > 0 && (
            <p className="ak-body text-ak-muted">
              {t(
                "imp.doneLeft",
                "{{count}} rows were left out. Fix them in your sheet and import again.",
                { count: problems.length },
              )}
            </p>
          )}
          <p className="ak-small text-ak-muted">
            {t(
              "imp.undoNote",
              "Made a mistake? You can undo this import for 24 hours, until a member is used.",
            )}
          </p>
          <div className="flex flex-col gap-2">
            <Button fullWidth onClick={() => navigate("/members")}>
              <Users className="w-4 h-4" aria-hidden />
              {t("imp.seeMembers", "See members")}
            </Button>
            <Button variant="secondary" fullWidth onClick={restart}>
              {t("imp.importMore", "Import more")}
            </Button>
            {(done.created ?? 0) > 0 && (
              <Button
                variant="ghost"
                fullWidth
                onClick={async () => {
                  if (await undo(done.batch_ids ?? [], done.created ?? 0)) {
                    refreshBatches();
                    restart();
                  }
                }}
              >
                {t("imp.undo", "Undo import")}
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
