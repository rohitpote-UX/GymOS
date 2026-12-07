import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Mic, MicOff } from "lucide-react";
import { recognitionCtor, speechLang, type Recognition } from "./speech";

interface Props {
  /** Called with what was heard. */
  onText: (text: string) => void;
  className?: string;
}

/** Tap, speak, done. Renders nothing where the browser cannot listen. */
export function VoiceButton({ onText, className = "" }: Props) {
  const { t, i18n } = useTranslation();
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const Ctor = recognitionCtor();

  useEffect(() => () => recRef.current?.abort(), []);

  if (!Ctor) return null;

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = speechLang(i18n.language || "en");
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e) => {
      const said = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (said) onText(said);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const label = listening
    ? t("help.stopListening", "Stop listening")
    : t("help.speak", "Speak instead of typing");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={listening}
      className={[
        "w-11 h-11 min-w-[44px] rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer",
        listening
          ? "bg-ak-red-solid text-ak-chalk animate-pulse"
          : "text-ak-muted hover:text-ak-ink",
        className,
      ].join(" ")}
    >
      {listening ? (
        <MicOff className="w-5 h-5" aria-hidden />
      ) : (
        <Mic className="w-5 h-5" aria-hidden />
      )}
    </button>
  );
}
