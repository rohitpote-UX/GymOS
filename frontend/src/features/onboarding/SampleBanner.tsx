import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlaskConical } from "lucide-react";
import { Button } from "../../components/ui";
import { confirmSheet, toast } from "../../components/feedback/feedbackStore";
import { errorMessage } from "../../api/client";
import { undoBatch } from "../import/api";

/** Shown while practice members exist: one tap removes all of them. */
export function SampleBanner({
  batchId,
  onRemoved,
}: {
  batchId: number;
  onRemoved: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    const ok = await confirmSheet({
      title: t("setup.removeSampleAsk", "Remove all sample members?"),
      message: t(
        "setup.removeSampleMsg",
        "Anything you tried on them (fees, attendance) is removed too. Your real members are not touched.",
      ),
      confirmText: t("setup.removeSample", "Remove sample data"),
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await undoBatch(batchId);
      toast.success(t("setup.sampleRemoved", "Sample data removed"));
      onRemoved();
      window.location.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-4 mt-3 rounded-2xl bg-ak-amber-tint border border-ak-line p-3 flex items-center gap-3">
      <FlaskConical className="w-5 h-5 shrink-0 text-ak-amber" aria-hidden />
      <p className="ak-small text-ak-ink flex-1 min-w-0">
        {t(
          "setup.sampleOn",
          "You are seeing sample members for practice. Remove them before adding real ones.",
        )}
      </p>
      <Button variant="secondary" loading={busy} onClick={remove}>
        {t("setup.removeShort", "Remove")}
      </Button>
    </div>
  );
}
