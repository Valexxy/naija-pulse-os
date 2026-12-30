import { NextRequest, NextResponse } from "next/server";
import { latLngToCell } from "h3-js";
import { getClaims } from "@/lib/presence-store";

export const dynamic = "force-dynamic";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * GET /api/rural-truth?lat=...&lng=...&state=...&lga=...&town=...
 * Coordinate-first credible intelligence for Rural Areas, LGAs, and Towns:
 * - GloFAS River Discharge & Flood Watch (Open-Meteo Flood API)
 * - Soil Moisture, Soil Temp & 3-Day Rain / Agro Advisory (Open-Meteo Agro)
 * - Nearest Water Points, Clinics, Markets & Schools within 12km (Overpass OSM)
 * - Uber H3 Spatial Cell + Local Ground Truth Claims
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const lga = (searchParams.get("lga") || "").trim();
  const town = (searchParams.get("town") || lga || state).trim();

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json({ ok: false, error: "Valid lat/lng required" }, { status: 400 });
  }

  const h3Cell = latLngToCell(lat, lng, 8);

  const overpassQ = `
    [out:json][timeout:6];
    (
      node(around:12000,${lat},${lng})["amenity"~"clinic|hospital|doctors|marketplace|school|drinking_water|fuel|bus_station|police|ferry_terminal"];
      node(around:12000,${lat},${lng})["man_made"="water_well"];
      node(around:12000,${lat},${lng})["railway"="station"];
    );
    out body 50;
  `;

  const [floodRes, agroRes, osmRes] = await Promise.allSettled([
    fetch(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge,river_discharge_max&forecast_days=5`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=soil_moisture_0_to_1cm,soil_temperature_0cm&daily=precipitation_sum,et0_fao_evapotranspiration&forecast_days=3`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQ)}`,
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  // 1. Flood & River Discharge
  let riverDischarge: number | null = null;
  let riverDischargeMax: number | null = null;
  if (floodRes.status === "fulfilled" && floodRes.value?.daily) {
    const arr = floodRes.value.daily.river_discharge as Array<number | null> | undefined;
    const maxArr = floodRes.value.daily.river_discharge_max as Array<number | null> | undefined;
    riverDischarge = arr?.[0] ?? null;
    riverDischargeMax = maxArr?.[0] ?? null;
  }
  const floodRisk: "LOW" | "MODERATE" | "HIGH" =
    riverDischarge !== null && riverDischarge >= 500
      ? "HIGH"
      : riverDischarge !== null && riverDischarge >= 120
      ? "MODERATE"
      : "LOW";

  // 2. Soil Moisture & Agro Advisory
  let soilMoisture: number | null = null;
  let soilTempC: number | null = null;
  let rain3dMm = 0;
  if (agroRes.status === "fulfilled" && agroRes.value) {
    const smArr = agroRes.value.hourly?.soil_moisture_0_to_1cm as Array<number | null> | undefined;
    const stArr = agroRes.value.hourly?.soil_temperature_0cm as Array<number | null> | undefined;
    const prArr = agroRes.value.daily?.precipitation_sum as Array<number | null> | undefined;
    soilMoisture = smArr?.[0] ?? null;
    soilTempC = stArr?.[0] ?? null;
    rain3dMm = Math.round(((prArr ?? []).reduce((a: number, b) => a + (b ?? 0), 0)) * 10) / 10;
  }

  const agroStatus =
    rain3dMm >= 35
      ? "HEAVY RAIN / EROSION WATCH"
      : soilMoisture !== null && soilMoisture < 0.12
      ? "DRY TOPSOIL — IRRIGATION NEEDED"
      : soilMoisture !== null && soilMoisture >= 0.22
      ? "OPTIMAL PLANTING & CROP MOISTURE"
      : "MODERATE FARMING CONDITIONS";

  // 3. Nearest Rural & Town Infrastructure within 12km
  const counts = { health: 0, markets: 0, schools: 0, water: 0, fuel: 0, transit: 0, police: 0 };
  const nearestSpots: Array<{ name: string; kind: string; distKm: number }> = [];

  if (osmRes.status === "fulfilled" && Array.isArray(osmRes.value?.elements)) {
    for (const el of osmRes.value.elements as Array<{
      lat?: number;
      lon?: number;
      tags?: Record<string, string>;
    }>) {
      if (!el.lat || !el.lon) continue;
      const am = el.tags?.amenity || "";
      const mm = el.tags?.man_made || "";
      const rw = el.tags?.railway || "";
      let kind = "Infrastructure";
      if (/clinic|hospital|doctors/.test(am)) {
        counts.health++;
        kind = "Health";
      } else if (am === "marketplace") {
        counts.markets++;
        kind = "Market";
      } else if (am === "school") {
        counts.schools++;
        kind = "School";
      } else if (am === "drinking_water" || mm === "water_well") {
        counts.water++;
        kind = "Water";
      } else if (am === "fuel") {
        counts.fuel++;
        kind = "Fuel";
      } else if (am === "bus_station" || am === "ferry_terminal" || rw === "station") {
        counts.transit++;
        kind = "Park / Transit";
      } else if (am === "police") {
        counts.police++;
        kind = "Police";
      }
      const name = el.tags?.name || `${kind} Point`;
      nearestSpots.push({
        name,
        kind,
        distKm: Math.round(haversineKm(lat, lng, el.lat, el.lon) * 10) / 10,
      });
    }
    nearestSpots.sort((a, b) => a.distKm - b.distKm);
  }

  const localClaims = getClaims(town === "Nigeria" ? undefined : town).slice(0, 6);

  const waterStress: "LOW" | "MODERATE" | "HIGH DRY-SPELL" =
    rain3dMm === 0 && soilMoisture !== null && soilMoisture < 0.14
      ? "HIGH DRY-SPELL"
      : rain3dMm < 5 && soilMoisture !== null && soilMoisture < 0.2
        ? "MODERATE"
        : "LOW";

  return NextResponse.json({
    ok: true,
    coordinate: { lat, lng, h3Cell },
    jurisdiction: { state, lga: lga || town, town },
    flood: {
      riverDischarge,
      riverDischargeMax,
      risk: floodRisk,
    },
    agro: {
      soilMoisture,
      soilTempC,
      rain3dMm,
      waterStress,
      advisory: agroStatus,
    },
    infrastructure12km: {
      counts,
      nearest: nearestSpots.slice(0, 6),
    },
    verifiedClaimsCount: localClaims.length,
    updatedAt: new Date().toISOString(),
  });
}
