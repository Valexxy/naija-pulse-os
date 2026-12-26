import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const tag = (req.nextUrl.searchParams.get("tag") || "").trim();
  const scope = (req.nextUrl.searchParams.get("scope") || "ALL").toUpperCase();

  try {
    const params = new URLSearchParams({
      limit: "250",
      hidebroken: "true",
      order: "clickcount",
      reverse: "true",
    });
    if (q) {
      params.set("name", q);
    } else if (tag) {
      params.set("tag", tag);
    } else if (scope === "NAIJA") {
      params.set("countrycode", "NG");
    }

    const [res, statsRes] = await Promise.all([
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${params.toString()}`, {
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      }),
      fetch("https://de1.api.radio-browser.info/json/stats", {
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
        signal: AbortSignal.timeout(2500),
      }).catch(() => null),
    ]);

    if (!res.ok) {
      return NextResponse.json({ ok: false, stations: [], totalDirectory: 40000 });
    }

    let totalDirectory = 40000;
    if (statsRes && statsRes.ok) {
      try {
        const sj = (await statsRes.json()) as { stations?: number };
        if (typeof sj.stations === "number" && sj.stations > 10000) totalDirectory = sj.stations;
      } catch {}
    }

    const raw = (await res.json()) as Array<{
      stationuuid?: string;
      name?: string;
      url_resolved?: string;
      url?: string;
      countrycode?: string;
      country?: string;
      state?: string;
      tags?: string;
      bitrate?: number;
    }>;

    const stations = raw
      .filter((s) => {
        const u = s.url_resolved || s.url || "";
        return /^https?:\/\//i.test(u) && !/youtube\.com|absradioandtv\.com|\.html($|\?)/i.test(u);
      })
      .slice(0, 220)
      .map((s) => ({
        id: `rb-${s.stationuuid || Math.random().toString(36).slice(2, 8)}`,
        name: (s.name || "Live FM").trim(),
        url: s.url_resolved || s.url || "",
        country: s.countrycode || s.country || "GLOBAL",
        state: s.state || s.country || "Global",
        tags: s.tags || "Music · Live",
        bitrate: s.bitrate || 128,
        scope: (s.countrycode === "NG" ? "NAIJA" : "INTL") as "NAIJA" | "INTL",
      }));

    return NextResponse.json({
      ok: true,
      stations,
      totalDirectory,
    });
  } catch {
    return NextResponse.json({ ok: false, stations: [], totalDirectory: 40000 });
  }
}
