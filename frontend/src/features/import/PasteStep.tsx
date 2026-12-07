import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { FileUp, Sparkles } from "lucide-react";
import { Button } from "../../components/ui";
import { SAMPLE_TEXT } from "./parse";

interface Props {
  text: string;
  onText: (text: string) => void;
  onNext: () => void;
}

/** Step 1: paste from Excel / Google Sheets, or pick a CSV file. */
export function PasteStep({ text, onText, onNext }: Props) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = async (file?: File) => {
    if (!file) return;
    onText(await file.text());
  };

  return (
    <section className="rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3">
      <div>
        <h2 className="ak-title text-ak-ink">
          {t("imp.pasteTitle", "Paste your register")}
        </h2>
        <p className="ak-small text-ak-muted mt-1">
          {t(
            "imp.pasteHelp",
            "In Excel, select the rows (with the heading row), copy, and paste here. Or pick a CSV file.",
          )}
        </p>
      </div>
      <label className="block">
        <span className="sr-only">
          {t("imp.pasteTitle", "Paste your register")}
        </span>
        <textarea
          value={text}
          onChange={(e) => onText(e.target.value)}
          rows={8}
          spellCheck={false}
          placeholder={t(
            "imp.pastePlaceholder",
            "Name   Phone   Plan   Start   End   Paid   Due",
          )}
          className="w-full min-h-40 px-3 py-2 rounded-xl bg-ak-sunken border border-ak-line ak-small font-mono text-ak-ink focus:outline-none focus:border-ak-red"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          className="hidden"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <FileUp className="w-4 h-4" aria-hidden />
          {t("imp.pickFile", "Pick CSV file")}
        </Button>
        <Button variant="ghost" onClick={() => onText(SAMPLE_TEXT)}>
          <Sparkles className="w-4 h-4" aria-hidden />
          {t("imp.useSample", "Show an example")}
        </Button>
      </div>
      <p className="ak-tiny text-ak-muted">
        {t(
          "imp.excelTip",
          "Saved as .xlsx? In Excel use File → Save As → CSV, or just copy and paste.",
        )}
      </p>
      <Button fullWidth disabled={!text.trim()} onClick={onNext}>
        {t("imp.next", "Next")}
      </Button>
    </section>
  );
}
