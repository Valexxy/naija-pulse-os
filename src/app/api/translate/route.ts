import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";
import { LANG_LABELS } from "@/lib/naija-i18n";
import type { LangMode } from "@/lib/types";

export const dynamic = "force-dynamic";

const trCache = new Map<string, { text: string; expiresAt: number }>();

const ISO_CODE: Record<LangMode, string> = {
  EN: "en",
  PIDGIN: "pcm",
  HAUSA: "ha",
  YORUBA: "yo",
  IGBO: "ig",
};

const INSTANT_UI_MAP: Record<Exclude<LangMode, "EN">, Record<string, string>> = {
  PIDGIN: {
    "hot sun": "Sun Hot Well-Well",
    "warm": "Weather Warm",
    "cool": "Weather Cool",
    "dusty · mask": "Dust Plenty · Wear Mask",
    "clean air": "Air Clean",
    "fair air": "Air Manageable",
    "no rain": "Rain No Go Fall",
    "rain likely": "Rain Fit Fall",
    "good solar": "Solar Dey Sharp",
    "low sun": "Sun Low Small",
    "more": "More",
    "world charts": "World Charts",
    "new songs": "New Jamz",
    "playlists": "Playlists",
    "my music": "My Jamz",
    "all channels": "All Channels",
    "all countries": "All Countries",
    "watch": "Watch",
    "load more": "Bring More",
    "search": "Find",
    "notify me": "Alert Me",
    "overview": "Summary",
    "stats": "Numbers",
    "events": "Events",
    "lineups": "Lineups",
    "check-in": "Check-In",
    "torch": "Torchlight",
    "ai verify": "AI Check",
    "weather, flood & worship": "Weather, Flood & Church/Mosque",
    "controls": "Settings",
    "all sections": "All Sides",
    "1. ask ai": "1. Ask AI",
    "2. gist & news": "2. Tori & News",
    "3. market": "3. Maket",
    "4. vibe & tv": "4. Jamz & TV",
    "5. area intel": "5. Area Gist",
    "6. sos": "6. SOS",
    "share vibe": "Share Gist",
    "continue": "Carry Go",
    "hide": "Hide Am",
    "select area:": "Pick Area:",
    "pwa vault": "App Vault",
    "save offline": "Save Offline",
    "sfx on": "Sound On",
    "3g lite": "3G Lite",
    "easy voice: on": "Easy Voice: ON",
    "hover tips: on": "Hover Gist: ON",
    "tools": "Tools",
    "online": "dey online",
  },
  HAUSA: {
    "hot sun": "Zafin Rana",
    "warm": "Dumi",
    "cool": "Sanyi",
    "dusty · mask": "Ƙura · Saka Mask",
    "clean air": "Iska Mai Tsabta",
    "fair air": "Iska Daidai",
    "no rain": "Babu Ruwa",
    "rain likely": "Ana Tsammanin Ruwa",
    "good solar": "Rana Mai Kyau",
    "low sun": "Rana Ta Yi Kasa",
    "more": "Ƙari",
    "global & naija music + fm": "Kiɗan Duniya da Najeriya + FM",
    "world charts": "Jerin Kiɗan Duniya",
    "new songs": "Sabbin Waƙoƙi",
    "playlists": "Jerin Waƙoƙi",
    "my music": "Waƙoƙina",
    "live tv & offline dvr cinema": "TV Kai Tsaye da Sinima",
    "all countries": "Duk Ƙasashe",
    "legal fast & fta": "Tashoshin Kyauta na Halal",
    "all channels": "Duk Tashoshi",
    "watch": "Kalla",
    "load more": "Ƙara Ɗauko",
    "search": "Bincika",
    "pinned match": "Wasan da Aka Zaɓa",
    "notify me": "Sanar da Ni",
    "overview": "Taƙaitawa",
    "stats": "Ƙididdiga",
    "events": "Abubuwan da Suka Faru",
    "lineups": "Jerin 'Yan Wasa",
    "watch-party": "Kallo Tare",
    "check-in": "Sanar da Wuri",
    "torch": "Fitila",
    "ai verify": "Tabbatar da AI",
    "session brain": "Kwamfutar Zama",
    "weather, flood & worship": "Yanayi, Ambaliya da Ibada",
    "1. my area & farm": "1. Yankina da Gona",
    "controls": "Sarrafawa",
    "hide": "Ɓoye",
    "select area:": "Zaɓi Yanki:",
    "pwa vault": "Ajiyar PWA",
    "save offline": "Ajiye Ba Tare da Yanar Gizo Ba",
    "sfx on": "Sauti A Kunne",
    "3g lite": "Yanayin 3G",
    "easy voice: on": "Murya Mai Sauƙi: KUNNE",
    "hover tips: on": "Bayani Idan An Taɓa: KUNNE",
    "tools": "Kayan Aiki",
    "online": "a kan layi",
  },
  YORUBA: {
    "hot sun": "Oòrùn Gbóná",
    "warm": "Ọ̀ọ̀rùn Dára",
    "cool": "Tutù",
    "dusty · mask": "Eruku · Wọ Mask",
    "clean air": "Afẹ́fẹ́ Mọ́",
    "fair air": "Afẹ́fẹ́ Dára",
    "no rain": "Òjò Kò Ní Rọ̀",
    "rain likely": "Òjò Lè Rọ̀",
    "good solar": "Oòrùn Solar Dára",
    "low sun": "Oòrùn Kéré",
    "more": "Síi",
    "global & naija music + fm": "Orin Àgbáyé & Nàìjíríà + FM",
    "world charts": "Àtẹ Orin Àgbáyé",
    "new songs": "Orin Tuntun",
    "playlists": "Àtòjọ Orin",
    "my music": "Orin Mi",
    "live tv & offline dvr cinema": "TV Lórí Afẹ́fẹ́ & Sinimá",
    "all countries": "Gbogbo Orílẹ̀-èdè",
    "legal fast & fta": "Ìkànnì Ọ̀fẹ́ Tó Bójú Mu",
    "all channels": "Gbogbo Ìkànnì",
    "watch": "Wò ó",
    "load more": "Gba Síi",
    "search": "Ṣàwárí",
    "pinned match": "Ìdíje Pàtàkì",
    "notify me": "Sọ Fún Mi",
    "overview": "Àkópọ̀",
    "stats": "Àkọsílẹ̀",
    "events": "Àwọn Ìṣẹ̀lẹ̀",
    "lineups": "Àtòjọ Agbábọ́ọ̀lù",
    "watch-party": "Ìwòran Àjọpọ̀",
    "check-in": "Fi Ibùdó Ránṣẹ́",
    "torch": "Fìtílà",
    "ai verify": "Àyẹ̀wò AI",
    "session brain": "Ọpọlọ Ìpàdé",
    "weather, flood & worship": "Ojú-ọjọ́, Ìkún-omi & Ìjọ́sìn",
    "1. my area & farm": "1. Agbègbè Mi & Oko",
    "controls": "Àwọn Ìṣàkóso",
    "hide": "Pa mọ́",
    "select area:": "Yan Agbègbè:",
    "pwa vault": "Àpótí PWA",
    "save offline": "Fipamọ́ Láìsí Íńtánẹ́ẹ̀tì",
    "sfx on": "Ohùn Wà Lórí",
    "3g lite": "3G Fẹ́lẹ́fẹ́lẹ́",
    "easy voice: on": "Ohùn Rọrùn: TAN",
    "hover tips: on": "Ìtọ́kasí: TAN",
    "tools": "Àwọn Irinṣẹ́",
    "online": "lórí ayélujára",
  },
  IGBO: {
    "hot sun": "Anyanwụ Dị Ọkụ",
    "warm": "Ọkụ Ntakịrị",
    "cool": "Oyi Dị Mma",
    "dusty · mask": "Uzuzu · Yiri Mask",
    "clean air": "Ikuku Dị Ọcha",
    "fair air": "Ikuku Dị Mma",
    "no rain": "Mmiri Agaghị Ezo",
    "rain likely": "Mmiri Nwere Ike Izo",
    "good solar": "Anwụ Solar Dị Mma",
    "low sun": "Anwụ Dị Obere",
    "more": "Ọzọ",
    "global & naija music + fm": "Egwu Ụwa na Naịjirịa + FM",
    "world charts": "Chaatị Ụwa",
    "new songs": "Egwu Ọhụrụ",
    "playlists": "Ndepụta Egwu",
    "my music": "Egwu M",
    "live tv & offline dvr cinema": "TV Ndụ na Sinima",
    "all countries": "Mba Niile",
    "legal fast & fta": "Ọwa Efu Dị Mma",
    "all channels": "Ọwa Niile",
    "watch": "Lelee",
    "load more": "Weta Ọzọ",
    "search": "Chọọ",
    "pinned match": "Egwuregwu Ahọpụtara",
    "notify me": "Gwa M",
    "overview": "Nchịkọta",
    "stats": "Ọnụọgụgụ",
    "events": "Ihe Mere",
    "lineups": "Ndepụta Ndị Egwu",
    "watch-party": "Nlele Ọnụ",
    "check-in": "Zipu Ebe M Nọ",
    "torch": "Ọkụ",
    "ai verify": "Nyocha AI",
    "session brain": "Ụbụrụ Oge",
    "weather, flood & worship": "Ihu Igwe, Idei Mmiri & Ofufe",
    "1. my area & farm": "1. Mpaghara M & Ugbo",
    "controls": "Njikwa",
    "hide": "Zoo",
    "select area:": "Họrọ Mpaghara:",
    "pwa vault": "Ebe Nchekwa PWA",
    "save offline": "Chekwaa Na-enweghị Ịntanetị",
    "sfx on": "Ụda Gbanyere",
    "3g lite": "3G Dị Mfe",
    "easy voice: on": "Olu Dị Mfe: GBANYERE",
    "hover tips: on": "Ndụmọdụ: GBANYERE",
    "tools": "Ngwaọrụ",
    "online": "n'ịntanetị",
  },
};

function splitLeadingSymbols(raw: string): { prefix: string; core: string; suffix: string } {
  const m = raw.match(/^([\s⚡🔥💡🛡️📍🚨🔊🗣️🔔✨📊📰📻📺⚽💼🏛️🏛🌍🇳🇬•·|\-–—]+)?([\s\S]*?)([\s▼▲►▶›‹→↗]+)?$/);
  if (!m) return { prefix: "", core: raw, suffix: "" };
  return { prefix: m[1] || "", core: (m[2] || "").trim(), suffix: m[3] || "" };
}

function lookupInstant(raw: string, lang: Exclude<LangMode, "EN">): string | null {
  const direct = INSTANT_UI_MAP[lang]?.[raw.toLowerCase()];
  if (direct) return direct;
  const { prefix, core, suffix } = splitLeadingSymbols(raw);
  if (core && core !== raw) {
    const hit = INSTANT_UI_MAP[lang]?.[core.toLowerCase()];
    if (hit) return `${prefix}${hit}${suffix}`;
  }
  return null;
}

function applyPidginFallback(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\bWeather Alert for\b/gi, "Weather Torí for"],
    [/\bWeather Alert\b/gi, "Weather Torí"],
    [/\bLight of the Nation\b/gi, "Light of di Nation"],
    [/\bWelcome back\b/gi, "Welcome back"],
    [/\bClarity creates speed\. Knock out your top task on the Day Planner first and the rest of the day flows\./gi, "Clear mind dey bring speed. Finish your main work for Day Planner first, everything else go flow."],
    [/\bExplore Full State & LGA\b/gi, "See Full State & LGA"],
    [/\bExplore Heritage & Photos\b/gi, "See Heritage & Pictures"],
    [/\bShow All\b/gi, "Show Everything"],
    [/\bRefresh\b/gi, "Fresh Am"],
    [/\bSign In Free\b/gi, "Enter Free"],
    [/\bSign In\b/gi, "Enter Account"],
    [/\bGround Truth Board\b/gi, "Street Truth Board"],
    [/\bProminent Places\b/gi, "Famous Places"],
    [/\bNews Watch Radar\b/gi, "Correct News Radar"],
    [/\bCommodity Prices\b/gi, "Market Prices"],
    [/\bLoad More\b/gi, "Bring More"],
    [/\bComplete state & local government facts\b/gi, "Full state & local govt gist"],
    [/\bVerified Prices & Quick Apply\b/gi, "Correct Prices & Sharp Apply"],
    [/\bQuick Jump\b/gi, "Sharp Jump"],
    [/\bDaily Intel\b/gi, "Today Gist"],
    [/\bSENTINEL RADAR\b/gi, "AREA RADAR"],
    [/\bLOCAL NEWS FIRST\b/gi, "AREA NEWS FIRST"],
    [/\bCOORDINATE RURAL & LGA TRUTH\b/gi, "STREET & LGA REAL TRUTH"],
    [/\bCITY ENCYCLOPEDIA\b/gi, "CITY FULL GIST"],
    [/\bALL COUNTRIES\b/gi, "All Kontri"],
    [/\bPETROL\b/gi, "Fuel (Petrol)"],
    [/\bDIESEL\b/gi, "Diesel"],
    [/\bCOOKING GAS\b/gi, "Cooking Gas"],
    [/\bper litre\b/gi, "for one litre"],
    [/\bper kg\b/gi, "for one kg"],
    [/\bInnovation, trade leadership & resilient hometown pride\./gi, "New ideas, strong maket oga & ogbonge hometown pride."],
    [/\binnovation\b/gi, "new ideas"],
    [/\btrade leadership\b/gi, "maket power"],
    [/\bresilient\b/gi, "strong-head"],
    [/\bhometown pride\b/gi, "hometown pride"],
    [/\brecent projects\b/gi, "new projects"],
    [/\bAll Sections\b/gi, "All Sides"],
    [/\bShare Vibe\b/gi, "Share Gist"],
    [/\bMy Alerts\b/gi, "My Alerts"],
    [/\bContinue\b/gi, "Carry Go"],
    [/\bControls\b/gi, "Settings"],
    [/\bLast:/gi, "Before:"],
    [/\bVisitor Survival Guide\b/gi, "Visitor Road & Area Guide"],
    [/\bEssential ground rules for\b/gi, "Main area rules for"],
    [/\bMarket-Day Cycle\b/gi, "Maket Day Turn"],
    [/\bPalace & Etiquette\b/gi, "Palace & Respect"],
    [/\bNetwork, POS & Cash\b/gi, "Network, POS & Moni"],
    [/\bLast-Mile Access\b/gi, "Okada, Keke & Road"],
    [/\bWater & PHC Clinic\b/gi, "Water & Chemist/Hospital"],
    [/\bShow Guide\b/gi, "Open Guide"],
    [/\bTown & City\b/gi, "Town & Big City"],
    [/\bWho is the\b/gi, "Who be di"],
    [/\bHover Tips:/gi, "Hover Gist:"],
    // Broad Nigerian Pidgin grammar & vocabulary rules
    [/\bdoes not have\b/gi, "no get"],
    [/\bdo not have\b/gi, "no get"],
    [/\bis not\b/gi, "no be"],
    [/\bare not\b/gi, "no be"],
    [/\bcannot\b/gi, "no fit"],
    [/\boperating under\b/gi, "wey dey run under"],
    [/\bwho assumed office\b/gi, "wey enter office"],
    [/\binstead,\b/gi, "instead,"],
    [/\bthe head of state\b/gi, "di oga pata-pata of kontri"],
    [/\bgovernment\b/gi, "govment"],
    [/\badministration\b/gi, "govment"],
    [/\bpeople\b/gi, "pipul"],
    [/\beveryone\b/gi, "evribodi"],
    [/\beverybody\b/gi, "evribodi"],
    [/\beverything\b/gi, "evritin"],
    [/\bsomething\b/gi, "somtin"],
    [/\bnothing\b/gi, "notin"],
    [/\bwith\b/gi, "wit"],
    [/\bthat\b/gi, "dat"],
    [/\bthis\b/gi, "dis"],
    [/\bthey\b/gi, "dem"],
    [/\bthem\b/gi, "dem"],
    [/\btheir\b/gi, "dia"],
    [/\bwhat\b/gi, "wetin"],
    [/\bwhere\b/gi, "wia"],
    [/\bfrom\b/gi, "from"],
    [/\bthe\b/gi, "di"],
    [/\bis a\b/gi, "na"],
    [/\bis\b/gi, "dey"],
    [/\bare\b/gi, "dey"],
    [/\bwill\b/gi, "go"],
    [/\bcan\b/gi, "fit"],
  ];
  let out = text;
  for (const [re, rep] of rules) out = out.replace(re, rep);
  return out;
}

async function translateViaLibre(text: string, targetIso: string): Promise<string | null> {
  if (targetIso === "pcm") return null;
  for (const host of ["https://translate.terraprint.co/translate", "https://lt.vern.cc/translate"]) {
    try {
      const res = await fetch(host, {
        method: "POST",
        signal: AbortSignal.timeout(2600),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: text, source: "en", target: targetIso, format: "text" }),
      });
      if (res.ok) {
        const j = (await res.json()) as { translatedText?: string };
        if (j.translatedText && j.translatedText.trim()) return j.translatedText.trim();
      }
    } catch {}
  }
  return null;
}

function normalizeForMt(raw: string): string {
  // All-caps English labels (e.g. "ALL COUNTRIES", "PETROL (per litre)") are often left untranslated as acronyms by MT engines.
  const letters = raw.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) {
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }
  return raw;
}

async function translateSingleGtx(text: string, targetIso: string): Promise<string | null> {
  if (targetIso === "pcm" || !text.trim()) return null;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetIso
    )}&dt=t&q=${encodeURIComponent(normalizeForMt(text))}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const out = (data[0] as Array<[string]>)
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
      .join("")
      .trim();
    return out || null;
  } catch {
    return null;
  }
}

async function translateBatchGtx(items: string[], targetIso: string): Promise<string[] | null> {
  if (targetIso === "pcm" || items.length === 0) return null;
  try {
    const SEP = "\n@@@\n";
    const joined = items.map(normalizeForMt).join(SEP);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetIso
    )}&dt=t&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const fullTranslated = (data[0] as Array<[string]>)
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
      .join("");
    const parts = fullTranslated.split(/\s*@@@\s*/);
    if (parts.length === items.length) {
      return parts.map((p, i) => (p.trim() ? p.trim() : items[i]));
    }
    // Fallback to parallel single-item GTX if batch delimiter was altered
    return await mapWithConcurrency(items, 8, async (src) => (await translateSingleGtx(src, targetIso)) || src);
  } catch {
    return null;
  }
}

async function translateViaLingva(text: string, targetIso: string): Promise<string | null> {
  if (targetIso === "pcm") return null;
  for (const host of ["https://lingva.ml", "https://lingva.thedaviddelta.com", "https://lingva.lunar.icu"]) {
    try {
      const res = await fetch(`${host}/api/v1/en/${targetIso}/${encodeURIComponent(text)}`, {
        signal: AbortSignal.timeout(2400),
      });
      if (res.ok) {
        const j = (await res.json()) as { translation?: string };
        if (j.translation && j.translation.trim()) return j.translation.trim();
      }
    } catch {}
  }
  return null;
}

async function translateViaMyMemory(text: string, targetIso: string): Promise<string | null> {
  if (targetIso === "pcm") return null;
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${targetIso}`,
      { signal: AbortSignal.timeout(2600) }
    );
    if (res.ok) {
      const j = (await res.json()) as { responseData?: { translatedText?: string } };
      const t = j.responseData?.translatedText?.trim();
      if (t && !/MYMEMORY WARNING/i.test(t)) return t;
    }
  } catch {}
  return null;
}

async function translateBatchGroq(items: string[], lang: Exclude<LangMode, "EN">): Promise<string[] | null> {
  const targetName = LANG_LABELS[lang]?.native || "Nigerian Pidgin";
  const raw = await callGroq(
    `You are a fast, accurate Nigerian translator. Translate each string in the input JSON array into natural, everyday ${targetName}. Keep numbers, currency (₦/$), @usernames, and Nigerian city/state names intact. Return ONLY a valid JSON array of strings of the exact same length (${items.length}).`,
    JSON.stringify(items),
    { maxTokens: 1600, temperature: 0.15 }
  ).catch(() => null);
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) return null;
    const arr = JSON.parse(match[0]) as unknown;
    if (Array.isArray(arr) && arr.length === items.length) {
      return arr.map((v, i) => (typeof v === "string" && v.trim() ? v.trim() : items[i]));
    }
  } catch {}
  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function translateSingle(text: string, lang: Exclude<LangMode, "EN">): Promise<string> {
  const instant = lookupInstant(text, lang);
  if (instant) return instant;

  const key = `${lang}:${text.slice(0, 140)}`;
  const hit = trCache.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.text;

  const iso = ISO_CODE[lang] || "en";
  let out: string | null = null;

  const groqBatch = await translateBatchGroq([text], lang);
  if (groqBatch?.[0]) out = groqBatch[0];

  if (!out && lang !== "PIDGIN") {
    const gtx = await translateBatchGtx([text], iso);
    if (gtx?.[0]) out = gtx[0];
  }
  if (!out && lang !== "PIDGIN") {
    out = (await translateViaLingva(text, iso)) || (await translateViaMyMemory(text, iso));
  }
  if (!out && lang === "PIDGIN") {
    out = applyPidginFallback(text);
  }

  const finalOut = out || text;
  if (finalOut.toLowerCase() !== text.toLowerCase()) {
    trCache.set(key, { text: finalOut, expiresAt: Date.now() + 24 * 3600_000 });
  }
  return finalOut;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; texts?: string[]; lang?: LangMode };
    const lang = body.lang || "EN";

    if (Array.isArray(body.texts)) {
      const cleanList = body.texts
        .map((t) => (typeof t === "string" ? t.trim().slice(0, 1200) : ""))
        .slice(0, 40);
      if (lang === "EN") {
        return NextResponse.json({ ok: true, translations: cleanList });
      }

      const out = [...cleanList];
      const missingIndices: number[] = [];
      const missingTexts: string[] = [];

      cleanList.forEach((src, i) => {
        if (!src) return;
        const instant = lookupInstant(src, lang);
        if (instant) {
          out[i] = instant;
          return;
        }
        const hit = trCache.get(`${lang}:${src.slice(0, 140)}`);
        if (hit && Date.now() < hit.expiresAt) {
          out[i] = hit.text;
          return;
        }
        missingIndices.push(i);
        missingTexts.push(src);
      });

      if (missingTexts.length > 0) {
        const iso = ISO_CODE[lang];
        const batchResult =
          (await translateBatchGroq(missingTexts, lang)) ||
          (lang !== "PIDGIN" ? await translateBatchGtx(missingTexts, iso) : null);

        if (batchResult) {
          missingIndices.forEach((origIdx, j) => {
            const val = batchResult[j] || missingTexts[j];
            out[origIdx] = val;
            if (val && val.toLowerCase() !== missingTexts[j].toLowerCase()) {
              trCache.set(`${lang}:${missingTexts[j].slice(0, 140)}`, {
                text: val,
                expiresAt: Date.now() + 24 * 3600_000,
              });
            }
          });
        } else {
          // Concurrency-limited open-source fallback per-item via Lingva -> LibreTranslate -> MyMemory -> Pidgin rules
          const fallbacks = await mapWithConcurrency(missingTexts, 6, async (src) => {
            const translated =
              lang !== "PIDGIN"
                ? (await translateViaLingva(src, iso)) ||
                  (await translateViaLibre(src, iso)) ||
                  (await translateViaMyMemory(src, iso))
                : null;
            return translated || (lang === "PIDGIN" ? applyPidginFallback(src) : src);
          });
          missingIndices.forEach((origIdx, j) => {
            const val = fallbacks[j];
            out[origIdx] = val;
            if (val && val !== missingTexts[j]) {
              trCache.set(`${lang}:${missingTexts[j].slice(0, 140)}`, {
                text: val,
                expiresAt: Date.now() + 24 * 3600_000,
              });
            }
          });
        }
      }

      return NextResponse.json({ ok: true, translations: out });
    }

    const text = (body.text || "").trim().slice(0, 800);
    if (!text || lang === "EN") {
      return NextResponse.json({ ok: true, translated: text });
    }

    const translated = await translateSingle(text, lang);
    return NextResponse.json({ ok: true, translated });
  } catch {
    return NextResponse.json({ ok: false, error: "Translation unavailable" }, { status: 400 });
  }
}
