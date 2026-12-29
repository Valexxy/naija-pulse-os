import { NextRequest, NextResponse } from "next/server";
import { latLngToCell } from "h3-js";
import { getClaims } from "@/lib/presence-store";
import { fetchNigeriaSectorFeeds } from "@/lib/nigeria-sector-feeds";

export const dynamic = "force-dynamic";

/**
 * GET /api/civic-intel?state=Anambra&lga=Ogbaru&town=Atani&lat=6.124&lng=6.775&format=json|csv
 * Open Civic & Rural-Urban Intelligence Feed for State Governments, Federal Agencies, NGOs, and Private Partners.
 * NDPA-compliant: zero personal PII, spatial H3 cell indexed.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const lga = (searchParams.get("lga") || "").trim();
  const town = (searchParams.get("town") || lga || state).trim();
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");
  const format = (searchParams.get("format") || "json").toLowerCase();

  const validCoords = !Number.isNaN(lat) && !Number.isNaN(lng);
  const h3Cell = validCoords ? latLngToCell(lat, lng, 8) : null;

  // Fetch live Open-Meteo weather + AQI in parallel
  let tempC: number | null = null;
  let rainProb: number | null = null;
  let usAqi: number | null = null;
  let pm25: number | null = null;

  if (validCoords) {
    const [wxRes, aqRes] = await Promise.allSettled([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m&hourly=precipitation_probability&forecast_days=1`,
        { signal: AbortSignal.timeout(4000) }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=pm2_5,us_aqi`,
        { signal: AbortSignal.timeout(4000) }
      ).then((r) => (r.ok ? r.json() : null)),
    ]);

    if (wxRes.status === "fulfilled" && wxRes.value) {
      tempC = wxRes.value.current?.temperature_2m ?? null;
      rainProb = wxRes.value.hourly?.precipitation_probability?.[0] ?? null;
    }
    if (aqRes.status === "fulfilled" && aqRes.value) {
      usAqi = aqRes.value.current?.us_aqi ?? null;
      pm25 = aqRes.value.current?.pm2_5 ?? null;
    }
  }

  const areaClaims = getClaims(town === "Nigeria" ? undefined : town).slice(0, 20);
  const federalEmergency = {
    nationalEmergency: "112",
    frscRoadSafety: "122",
    ncdcHealth: "6232",
    nemaDisaster: "0800-CALL-NEMA",
  };

  if (format === "csv") {
    const rows = [
      ["record_type", "state", "lga", "town", "h3_cell", "category", "summary", "confidence_pct", "timestamp_utc"].join(","),
      [
        "ENVIRONMENTAL_TELEMETRY",
        `"${state}"`,
        `"${lga}"`,
        `"${town}"`,
        `"${h3Cell || ""}"`,
        "weather_aqi",
        `"Temp=${tempC ?? "N/A"}C; RainProb=${rainProb ?? "N/A"}%; US_AQI=${usAqi ?? "N/A"}; PM2.5=${pm25 ?? "N/A"}"`,
        "100",
        new Date().toISOString(),
      ].join(","),
      ...areaClaims.map((c) =>
        [
          "GROUND_TRUTH_CLAIM",
          `"${state}"`,
          `"${lga}"`,
          `"${(c.town || town).replace(/"/g, "'")}"`,
          `"${h3Cell || ""}"`,
          `"${c.category}"`,
          `"${(c.text || "").replace(/"/g, "'")}"`,
          String(Math.round((c.confidence ?? 0.5) * 100)),
          new Date().toISOString(),
        ].join(",")
      ),
    ].join("\n");

    return new NextResponse(rows, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="naija-pulse-civic-${state.toLowerCase().replace(/\s+/g, "-")}.csv"`,
      },
    });
  }

  const sectorData = await fetchNigeriaSectorFeeds({ sector: "ALL", state }).catch(() => ({
    items: [],
    counts: { GOV: 0, NGO: 0, PRIVATE: 0 },
    channelsConnected: 0,
    generatedAt: new Date().toISOString(),
  }));

  return NextResponse.json({
    ok: true,
    ndpaCompliant: true,
    jurisdiction: { state, lga: lga || town, town, lat, lng, h3Cell },
    environment: { tempC, rainProb, usAqi, pm25 },
    federalEmergency,
    verifiedGroundTruthCount: areaClaims.length,
    claims: areaClaims,
    sectorCounts: sectorData.counts,
    channelsConnected: sectorData.channelsConnected,
    sectorUpdates: sectorData.items.slice(0, 15),
    generatedAt: new Date().toISOString(),
  });
}
