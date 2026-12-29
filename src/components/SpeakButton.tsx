"use client";

import { useState } from "react";
import { Volume2, Square } from "lucide-react";
import { useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";
import { speakAloud, stopSpeaking } from "@/lib/tts";

export function SpeakButton({
  text,
  compact = false,
  className = "",
}: {
  text: string;
  compact?: boolean;
  className?: string;
}) {
  const { lang } = useUI();
  const [speaking, setSpeaking] = useState(false);
  const strings = tStrings(lang);

  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakAloud(text, lang, () => setSpeaking(false));
    if (ok) setSpeaking(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={speaking ? strings.stopLabel : strings.listenLabel}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[8px] font-bold transition ${
        speaking
          ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
          : "border-cyan-500/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/25"
      } ${className}`}
    >
      {speaking ? <Square className="h-2.5 w-2.5" /> : <Volume2 className="h-2.5 w-2.5" />}
      {!compact && <span>{speaking ? strings.stopLabel : strings.listenLabel}</span>}
    </button>
  );
}
