import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { LRUCache } from "lru-cache";

export const dynamic = "force-dynamic";

const audioCache = new LRUCache<string, Uint8Array>({
  max: 60,
  ttl: 30 * 60_000,
});

function normalizeNigerianSpeech(raw: string): string {
  return raw
    .replace(/[#*_`>~]/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/₦\s?(\d[\d,]*)/g, "$1 Naira")
    .replace(/₦/g, " Naira ")
    .replace(/\bWAT\b/g, "West Africa Time")
    .replace(/\bLGA\b/g, "Local Government Area")
    .replace(/°C/g, " degrees Celsius ")
    .replace(/km\/h/gi, " kilometers per hour ")
    .replace(/W\/m²/gi, " watts per square meter ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 650);
}

async function fetchGoogleTranslateTts(text: string, lang = "EN"): Promise<Buffer> {
  const tlMap: Record<string, string> = {
    YO: "yo",
    IG: "ig",
    HA: "ha",
    PIDGIN: "en-NG",
    EN: "en-NG",
  };
  const tl = tlMap[lang.toUpperCase()] || "en-NG";
  // Split into <=185-char chunks at word/sentence boundaries
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > 185) {
      if (cur) chunks.push(cur);
      cur = w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) chunks.push(cur);

  const buffers: Buffer[] = [];
  for (const c of chunks.slice(0, 4)) {
    const u = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(c)}&tl=${tl}&client=tw-ob`;
    const res = await fetch(u, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error(`GTTS HTTP ${res.status}`);
    buffers.push(Buffer.from(await res.arrayBuffer()));
  }
  return Buffer.concat(buffers);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawText = (searchParams.get("text") || "").trim();
  const voiceParam = (searchParams.get("voice") || "ezinne").toLowerCase();
  const langParam = (searchParams.get("lang") || "EN").toUpperCase();

  const text = normalizeNigerianSpeech(rawText);
  if (!text) {
    return NextResponse.json({ error: "No speech text provided" }, { status: 400 });
  }

  const voice = voiceParam === "abeo" ? "en-NG-AbeoNeural" : "en-NG-EzinneNeural";
  const cacheKey = `${voice}:${langParam}:${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(cached.byteLength),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=1800",
      },
    });
  }

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("TTS timeout")), 3500);
      audioStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      audioStream.on("end", () => {
        clearTimeout(timer);
        resolve();
      });
      audioStream.on("error", (err: Error) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    const buf = Buffer.concat(chunks);
    const bytes = new Uint8Array(buf);
    audioCache.set(cacheKey, bytes);

    return new NextResponse(buf, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(buf.byteLength),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=1800",
      },
    });
  } catch {
    try {
      const fallbackBuf = await fetchGoogleTranslateTts(text, langParam);
      audioCache.set(cacheKey, new Uint8Array(fallbackBuf));
      return new NextResponse(new Uint8Array(fallbackBuf), {
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(fallbackBuf.byteLength),
          "Accept-Ranges": "bytes",
          "Cache-Control": "public, max-age=1800",
        },
      });
    } catch {
      return NextResponse.json({ error: "Nigerian neural TTS unavailable" }, { status: 503 });
    }
  }
}
