import { LANG_LABELS } from "./naija-i18n";
import type { LangMode } from "./types";

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let ttsGeneration = 0;

// Tiny 44-byte silent WAV to unlock the Audio element synchronously during user click
const SILENT_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function stopSpeaking(): void {
  if (typeof window === "undefined") return;
  ttsGeneration += 1;
  try {
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.removeAttribute("src");
      activeAudio.load();
      activeAudio = null;
    }
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
  } catch {}
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

function normalizeForSpeech(text: string, hasNativeVoice: boolean): string {
  let clean = text
    .replace(/[#*_`>~]/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/₦/g, " Naira ")
    .replace(/\bWAT\b/g, "West Africa Time")
    .replace(/\bLGA\b/g, "Local Government Area")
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

function speakBrowserFallback(rawText: string, lang: LangMode, onEnd?: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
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

export function speakAloud(
  rawText: string,
  lang: LangMode = "EN",
  onEnd?: () => void,
  voice: "ezinne" | "abeo" = "ezinne"
): boolean {
  if (typeof window === "undefined") return false;
  const trimmed = rawText.trim();
  if (!trimmed) return false;

  stopSpeaking();
  const myGen = ttsGeneration;

  // Create & unlock Audio element synchronously inside the user-click gesture
  const audio = new Audio(SILENT_WAV);
  audio.volume = 1.0;
  activeAudio = audio;
  void audio.play().catch(() => {});

  const url = `/api/tts?voice=${voice}&lang=${lang}&text=${encodeURIComponent(trimmed.slice(0, 650))}`;
  fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error("TTS HTTP error");
      const blob = await res.blob();
      if (myGen !== ttsGeneration || activeAudio !== audio) return;
      const objUrl = URL.createObjectURL(blob);
      activeObjectUrl = objUrl;
      audio.src = objUrl;
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: trimmed.slice(0, 80),
            artist: "Naija Pulse OS · Nigerian Voice",
            album: "Live Audio Briefing",
          });
          navigator.mediaSession.playbackState = "playing";
          navigator.mediaSession.setActionHandler("play", () => {
            void activeAudio?.play().catch(() => {});
            navigator.mediaSession.playbackState = "playing";
          });
          navigator.mediaSession.setActionHandler("pause", () => {
            activeAudio?.pause();
            navigator.mediaSession.playbackState = "paused";
          });
          navigator.mediaSession.setActionHandler("stop", () => {
            stopSpeaking();
            onEnd?.();
          });
        } catch {}
      }
      audio.onended = () => {
        if (myGen === ttsGeneration) stopSpeaking();
        onEnd?.();
      };
      audio.onerror = () => {
        if (myGen !== ttsGeneration) return;
        stopSpeaking();
        if (!speakBrowserFallback(trimmed, lang, onEnd)) onEnd?.();
      };
      await audio.play();
    })
    .catch(() => {
      if (myGen !== ttsGeneration) return;
      stopSpeaking();
      if (!speakBrowserFallback(trimmed, lang, onEnd)) onEnd?.();
    });

  return true;
}
