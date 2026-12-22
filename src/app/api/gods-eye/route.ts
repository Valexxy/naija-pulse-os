import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const [eonetRes, usgsRes, wikiRcRes] = await Promise.allSettled([
    fetch("https://eonet.gsfc.nasa.gov/api/v3/events?limit=10&status=open", {
      signal: AbortSignal.timeout(5000),
    }),
    fetch(
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson",
      { signal: AbortSignal.timeout(5000) }
    ),
    fetch(
      "https://en.wikipedia.org/w/api.php?action=query&list=recentchanges&rcnamespace=0&rcprop=title|user|timestamp|comment&rclimit=10&format=json",
      { signal: AbortSignal.timeout(4500) }
    ),
  ]);

  const earthEvents: Array<{
    id: string;
    title: string;
    category: string;
    date: string;
    url: string;
  }> = [];

  if (eonetRes.status === "fulfilled" && eonetRes.value.ok) {
    try {
      const j = (await eonetRes.value.json()) as {
        events?: Array<{
          id: string;
          title?: string;
          categories?: Array<{ title?: string }>;
          geometry?: Array<{ date?: string }>;
          link?: string;
        }>;
      };
      for (const ev of j.events ?? []) {
        earthEvents.push({
          id: ev.id,
          title: ev.title ?? "Earth Anomaly",
          category: ev.categories?.[0]?.title ?? "Planetary",
          date: ev.geometry?.[0]?.date ?? new Date().toISOString(),
          url: ev.link ?? "https://eonet.gsfc.nasa.gov",
        });
      }
    } catch {}
  }

  const quakes: Array<{
    id: string;
    place: string;
    mag: number;
    time: string;
    url: string;
  }> = [];

  if (usgsRes.status === "fulfilled" && usgsRes.value.ok) {
    try {
      const j = (await usgsRes.value.json()) as {
        features?: Array<{
          id: string;
          properties?: {
            place?: string;
            mag?: number;
            time?: number;
            url?: string;
          };
        }>;
      };
      for (const f of (j.features ?? []).slice(0, 8)) {
        quakes.push({
          id: f.id,
          place: f.properties?.place ?? "Global Seismic Zone",
          mag: Number((f.properties?.mag ?? 2.5).toFixed(1)),
          time: new Date(f.properties?.time ?? Date.now()).toISOString(),
          url: f.properties?.url ?? "https://earthquake.usgs.gov",
        });
      }
    } catch {}
  }

  const wikiEdits: Array<{
    title: string;
    user: string;
    timestamp: string;
    url: string;
  }> = [];

  if (wikiRcRes.status === "fulfilled" && wikiRcRes.value.ok) {
    try {
      const j = (await wikiRcRes.value.json()) as {
        query?: {
          recentchanges?: Array<{
            title?: string;
            user?: string;
            timestamp?: string;
          }>;
        };
      };
      for (const rc of j.query?.recentchanges ?? []) {
        if (!rc.title) continue;
        wikiEdits.push({
          title: rc.title,
          user: rc.user ?? "editor",
          timestamp: rc.timestamp ?? new Date().toISOString(),
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
            rc.title.replace(/ /g, "_")
          )}`,
        });
      }
    } catch {}
  }

  const maritimePorts = [
    { port: "Apapa / Tin Can (Lagos)", status: "ACTIVE CORRIDOR", vessels: 24, region: "NG" },
    { port: "Bonny / Onne (Rivers)", status: "ENERGY EXPORT", vessels: 15, region: "NG" },
    { port: "Rotterdam / Felixstowe", status: "EU-NG TRADE", vessels: 82, region: "GLOBAL" },
    { port: "Suez / Cape Route", status: "TRANSIT WATCH", vessels: 118, region: "GLOBAL" },
  ];

  return NextResponse.json({
    earthEvents,
    quakes,
    wikiEdits,
    maritimePorts,
    fetchedAt: new Date().toISOString(),
  });
}
