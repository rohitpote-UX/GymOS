import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { LifeBuoy, MessageCircle, Square, Volume2 } from "lucide-react";
import { Button, Sheet } from "../../components/ui";
import { buildWaUrl } from "../../lib/whatsapp";
import {
  findVoice,
  onVoicesReady,
  speak,
  speechLang,
  stopSpeaking,
} from "./speech";
import { TOPIC_ICONS, type TopicKey } from "./topics";

/** Our support WhatsApp number, set at build time (VITE_SUPPORT_WHATSAPP). Without it we open the in-app help desk. */
const SUPPORT_WA =
  (import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined)?.replace(
    /\D/g,
    "",
  ) || "";

interface Props {
  open: boolean;
  topic: TopicKey;
  onClose: () => void;
}

/** "How does this screen work?" — three picture steps, read aloud, and a way to ask a person. */
export function HelpSheet({ open, topic, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = speechLang(i18n.language || "en");
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => onVoicesReady(() => setCanSpeak(!!findVoice(lang))), [lang]);
  useEffect(() => {
    if (!open) {
      stopSpeaking();
      setSpeaking(false);
    }
  }, [open]);

  const title = t(`help.${topic}.title`);
  const steps = [1, 2, 3].map((n) => t(`help.${topic}.s${n}`));
  const icons = TOPIC_ICONS[topic];

  const readAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = [title, ...steps.map((s, i) => `${i + 1}. ${s}`)].join(". ");
    if (speak(text, lang, () => setSpeaking(false))) setSpeaking(true);
  };

  const askWhatsApp = () => {
    const msg = t(
      "help.waMessage",
      'Hello, I need help with the "{{screen}}" screen.',
      { screen: title },
    );
    window.open(buildWaUrl(SUPPORT_WA, msg), "_blank", "noopener");
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={t("help.subtitle", "How this screen works")}
    >
      <div className="space-y-4">
        <ol className="space-y-3">
          {steps.map((text, i) => {
            const Icon = icons[i];
            return (
              <li
                key={i}
                className="flex items-center gap-3 rounded-2xl bg-ak-sunken border border-ak-line p-3"
              >
                <span className="relative w-14 h-14 rounded-2xl bg-ak-surface border border-ak-line grid place-items-center shrink-0">
                  <Icon className="w-7 h-7 text-ak-red" aria-hidden />
                  <span className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-ak-ink text-ak-surface ak-tiny font-bold grid place-items-center tabular-nums">
                    {i + 1}
                  </span>
                </span>
                <p className="ak-body text-ak-ink">{text}</p>
              </li>
            );
          })}
        </ol>

        {canSpeak && (
          <Button
            variant="secondary"
            fullWidth
            onClick={readAloud}
            aria-pressed={speaking}
          >
            {speaking ? (
              <Square className="w-4 h-4" aria-hidden />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden />
            )}
            {speaking
              ? t("help.stopReading", "Stop")
              : t("help.readAloud", "Read aloud")}
          </Button>
        )}

        <div className="border-t border-ak-line pt-4 space-y-2">
          <p className="ak-small text-ak-muted">
            {t("help.stillStuck", "Still stuck? Ask us.")}
          </p>
          {SUPPORT_WA ? (
            <Button variant="secondary" fullWidth onClick={askWhatsApp}>
              <MessageCircle className="w-4 h-4" aria-hidden />
              {t("help.whatsapp", "Ask on WhatsApp")}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            fullWidth
            onClick={() => {
              onClose();
              navigate("/support");
            }}
          >
            <LifeBuoy className="w-4 h-4" aria-hidden />
            {t("help.askInApp", "Write to support")}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
