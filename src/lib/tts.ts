import { LANG_LABELS } from "./naija-i18n";
import type { LangMode } from "./types";

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}

function normalizeForSpeech(text: string, hasNativeVoice: boolean): string {
  let clean = text
    .replace(/[#*_`>~]/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/₦/g, " Naira ")
    .replace(/°C/g, " degrees ")
    .replace(/km\/h/gi, " kilometers per hour ")
    .replace(/\s+/g, " ")
    .trim();

  if (!hasNativeVoice) {
    clean = clean
      .replace(/[ẹẸ]/g, "eh")
      .replace(/[ọỌ]/g, "aw")
      .replace(/[ṣṢ]/g, "sh")
      .replace(/[ịỊ]/g, "ee")
      .replace(/[ụỤ]/g, "oo")
      .replace(/[ṅṄ]/g, "ng")
      .replace(/[ɓƁ]/g, "b")
      .replace(/[ɗƊ]/g, "d")
      .replace(/[ƙƘ]/g, "k");
  }
  return clean;
}

export function speakAloud(
  rawText: string,
  lang: LangMode = "EN",
  onEnd?: () => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  if (!rawText.trim()) return false;

  try {
    window.speechSynthesis.cancel();
    const targetBcp = LANG_LABELS[lang]?.bcp47 || "en-NG";
    const prefix = targetBcp.split("-")[0];
    const voices = window.speechSynthesis.getVoices();
    const nativeVoice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix) && prefix !== "en");
    const chosenVoice =
      nativeVoice ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en-ng")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));

    const clean = normalizeForSpeech(rawText, Boolean(nativeVoice));
    if (!clean) return false;

    const utter = new SpeechSynthesisUtterance(clean);
    if (chosenVoice) utter.voice = chosenVoice;
    utter.lang = chosenVoice?.lang || "en-NG";
    utter.rate = lang === "EN" ? 0.98 : 0.92;
    utter.pitch = 1.0;
    if (onEnd) {
      utter.onend = onEnd;
      utter.onerror = onEnd;
    }
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
