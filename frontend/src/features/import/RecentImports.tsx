import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import { errorMessage } from "../../api/client";
import { Button } from "../../components/ui";
import { confirmSheet, toast } from "../../components/feedback/feedbackStore";
import { formatDateTime } from "../../lib/formatters";
import { undoBatch, undoProblem, type Batch } from "./api";

/** Explain an undo refusal in plain words. */
export function useUndoText() {
  const { t } = useTranslation();
  return (err: unknown) => {
    const p = undoProblem(err);
    if (p?.code === "undo_expired")
      return t(
        "imp.undoExpired",
        "More than 24 hours have passed. Remove members one by one instead.",
      );
    if (p?.code === "undo_touched")
      return t(
        "imp.undoTouched",
        "Cannot undo: these members were already used (fee, attendance…): {{names}}",
        {
          names: p.names.slice(0, 5).join(", "),
        },
      );
    return errorMessage(err);
  };
}

/** Undo one or more import runs after asking once. Returns true when done. */
export function useUndo() {
  const { t } = useTranslation();
  const explain = useUndoText();
  return async (ids: number[], count: number) => {
    const ok = await confirmSheet({
      title: t(
        "imp.undoAsk",
        "Remove the {{count}} members added in this import?",
        { count },
      ),
      message: t(
        "imp.undoAskMsg",
        "Their opening fees and dues are removed too.",
      ),
      confirmText: t("imp.undo", "Undo import"),
      danger: true,
    });
    if (!ok) return false;
    try {
      let removed = 0;
      for (const id of ids) removed += await undoBatch(id);
      toast.success(
        t("imp.undone", "{{count}} members removed", { count: removed }),
      );
      return true;
    } catch (err) {
      toast.error(explain(err));
      return false;
    }
  };
}

interface Props {
  batches: Batch[];
  onChanged: () => void;
}

export function RecentImports({ batches, onChanged }: Props) {
  const { t } = useTranslation();
  const undo = useUndo();
  if (batches.length === 0) return null;
  return (
    <section className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-2">
      <h2 className="ak-body font-semibold text-ak-ink">
        {t("imp.recent", "Earlier imports")}
      </h2>
      <ul className="divide-y divide-ak-line">
        {batches.map((b) => (
          <li
            key={b.id}
            className="flex items-center justify-between gap-3 py-2"
          >
            <div className="min-w-0">
              <p className="ak-body text-ak-ink tabular-nums">
                {b.status === "undone"
                  ? t("imp.batchUndone", "Undone")
                  : b.kind === "sample"
                    ? t("imp.batchSample", "{{count}} sample members", {
                        count: b.created_count,
                      })
                    : t("imp.batchAdded", "{{count}} added", {
                        count: b.created_count,
                      })}
              </p>
              <p className="ak-small text-ak-muted tabular-nums">
                {formatDateTime(b.created_at)}
              </p>
            </div>
            {b.can_undo && (
              <Button
                variant="ghost"
                onClick={async () =>
                  (await undo([b.id], b.created_count)) && onChanged()
                }
              >
                <Undo2 className="w-4 h-4" aria-hidden />
                {t("imp.undo", "Undo import")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
