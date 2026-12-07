import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { CircleHelp } from "lucide-react";
import { IconButton } from "../../components/ui";
import { HelpSheet } from "./HelpSheet";
import { topicFor } from "./topics";

/** The "?" in the top bar / sidebar. Help follows whichever screen is open. */
export function HelpButton({ small = false }: { small?: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const topic = topicFor(pathname);
  return (
    <>
      <IconButton
        label={t("help.button", "Help for this screen")}
        variant="ghost"
        icon={<CircleHelp className={small ? "w-4 h-4" : "w-5 h-5"} />}
        onClick={() => setOpen(true)}
      />
      <HelpSheet open={open} topic={topic} onClose={() => setOpen(false)} />
    </>
  );
}
