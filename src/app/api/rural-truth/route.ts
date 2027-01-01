import { NextRequest, NextResponse } from "next/server";
import { latLngToCell } from "h3-js";
import { getClaims } from "@/lib/presence-store";

export const dynamic = "force-dynamic";

const infraCache = new Map<
  string,
  {
    counts: { health: number; markets: number; schools: number; water: number; fuel: number; transit: number; police: number };
    nearest: Array<{ name: string; kind: string; distKm: number; address?: string; phone?: string; hours?: string; lat?: number; lng?: number }>;
    expiresAt: number;
  }
>();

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
      nwr(around:15000,${lat},${lng})["amenity"~"clinic|hospital|doctors|pharmacy|marketplace|school|college|university|drinking_water|fuel|bus_station|police|ferry_terminal"];
      nwr(around:15000,${lat},${lng})["shop"="supermarket"];
      nwr(around:15000,${lat},${lng})["man_made"="water_well"];
      nwr(around:15000,${lat},${lng})["railway"="station"];
    );
    out center 70;
  `;

  const fetchOsm = async () => {
    for (const endpoint of [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
    ]) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(overpassQ)}`,
          signal: AbortSignal.timeout(5500),
          cache: "no-store",
        });
        if (res.ok) {
          const j = await res.json();
          if (Array.isArray(j?.elements) && j.elements.length > 0) return j;
        }
      } catch {}
    }
    return null;
  };

  const [floodRes, agroRes, osmRes] = await Promise.allSettled([
    fetch(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge,river_discharge_max&forecast_days=5`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&hourly=soil_moisture_0_to_1cm,soil_temperature_0cm&daily=precipitation_sum,et0_fao_evapotranspiration&forecast_days=3`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetchOsm(),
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
  const nearestSpots: Array<{
    name: string;
    kind: string;
    distKm: number;
    address?: string;
    phone?: string;
    hours?: string;
    lat?: number;
    lng?: number;
  }> = [];

  if (osmRes.status === "fulfilled" && Array.isArray(osmRes.value?.elements)) {
    for (const el of osmRes.value.elements as Array<{
      lat?: number;
      lon?: number;
      center?: { lat?: number; lon?: number };
      tags?: Record<string, string>;
    }>) {
      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (!elLat || !elLon) continue;
      const am = el.tags?.amenity || "";
      const shop = el.tags?.shop || "";
      const mm = el.tags?.man_made || "";
      const rw = el.tags?.railway || "";
      let kind = "Infrastructure";
      if (/clinic|hospital|doctors|pharmacy/.test(am)) {
        counts.health++;
        kind = "Health";
      } else if (am === "marketplace" || shop === "supermarket") {
        counts.markets++;
        kind = "Market";
      } else if (/school|college|university/.test(am)) {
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
      const phone = el.tags?.phone || el.tags?.["contact:phone"] || el.tags?.["contact:mobile"] || undefined;
      const addrParts = [el.tags?.["addr:housenumber"], el.tags?.["addr:street"], el.tags?.["addr:suburb"] || el.tags?.["addr:city"]].filter(Boolean);
      const address = el.tags?.["addr:full"] || (addrParts.length ? addrParts.join(", ") : `${town}, ${state}`);
      const hours = el.tags?.opening_hours || undefined;
      nearestSpots.push({
        name,
        kind,
        distKm: Math.round(haversineKm(lat, lng, elLat, elLon) * 10) / 10,
        address,
        phone,
        hours,
        lat: elLat,
        lng: elLon,
      });
    }
    nearestSpots.sort((a, b) => a.distKm - b.distKm);
  }

  const cacheKey = `v2:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cachedInfra = infraCache.get(cacheKey);
  if (cachedInfra && Date.now() < cachedInfra.expiresAt && cachedInfra.nearest.length > 0) {
    counts.health = cachedInfra.counts.health;
    counts.markets = cachedInfra.counts.markets;
    counts.schools = cachedInfra.counts.schools;
    counts.water = cachedInfra.counts.water;
    counts.fuel = cachedInfra.counts.fuel;
    counts.transit = cachedInfra.counts.transit;
    counts.police = cachedInfra.counts.police;
    nearestSpots.push(...cachedInfra.nearest);
  }

  // Fast Photon (Komoot OSM) + Wikipedia GeoSearch fallback if Overpass timed out or returned sparse nodes
  if (nearestSpots.length < 4) {
    const seenSpot = new Set(nearestSpots.map((s) => `${s.kind}:${s.name.toLowerCase()}`));

    // 1) Instant Wikipedia GeoSearch within 10km (schools, hospitals, markets, landmarks)
    try {
      const wRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=25&format=json`,
        { signal: AbortSignal.timeout(3500), cache: "no-store" }
      );
      if (wRes.ok) {
        const wj = (await wRes.json()) as {
          query?: { geosearch?: Array<{ title: string; dist: number }> };
        };
        for (const g of wj.query?.geosearch ?? []) {
          const t = g.title.toLowerCase();
          let kind = "Market";
          let key: keyof typeof counts = "markets";
          if (/hospital|clinic|medical|health|teaching/i.test(t)) {
            kind = "Health";
            key = "health";
          } else if (/school|college|university|polytechnic|academy|seminary|institute/i.test(t)) {
            kind = "School";
            key = "schools";
          } else if (/market|plaza|mall|trade/i.test(t)) {
            kind = "Market";
            key = "markets";
          } else if (/river|water|dam|lake|creek/i.test(t)) {
            kind = "Water";
            key = "water";
          } else if (/bridge|station|airport|port|terminal|park|road/i.test(t)) {
            kind = "Park / Transit";
            key = "transit";
          } else if (/police|barracks|command/i.test(t)) {
            kind = "Police";
            key = "police";
          } else {
            continue;
          }
          const sk = `${kind}:${t}`;
          if (!seenSpot.has(sk)) {
            seenSpot.add(sk);
            counts[key]++;
            nearestSpots.push({
              name: g.title,
              kind,
              distKm: Math.round((g.dist / 1000) * 10) / 10,
            });
          }
        }
      }
    } catch {}

    // 2) Multi-niche Photon OSM query anchored to exact town + state (excluding place/town nodes)
    const probes: Array<{ q: string; kind: string; key: keyof typeof counts }> = [
      { q: "hospital", kind: "Health", key: "health" },
      { q: "pharmacy", kind: "Health", key: "health" },
      { q: "market", kind: "Market", key: "markets" },
      { q: "supermarket", kind: "Market", key: "markets" },
      { q: "school", kind: "School", key: "schools" },
      { q: "fuel station", kind: "Fuel", key: "fuel" },
      { q: "police station", kind: "Police", key: "police" },
      { q: "bus station", kind: "Park / Transit", key: "transit" },
      { q: "water", kind: "Water", key: "water" },
    ];
    const bbox = `&bbox=${(lng - 0.16).toFixed(4)},${(lat - 0.16).toFixed(4)},${(lng + 0.16).toFixed(4)},${(lat + 0.16).toFixed(4)}`;
    await Promise.allSettled(
      probes.map(async (pr) => {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(`${pr.q} ${state} Nigeria`)}&lat=${lat}&lon=${lng}${bbox}&limit=6`,
          { signal: AbortSignal.timeout(4500), cache: "no-store" }
        );
        if (!res.ok) return;
        const j = (await res.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: { name?: string; osm_key?: string; osm_value?: string; street?: string; locality?: string; city?: string; state?: string; country?: string };
          }>;
        };
        for (const f of j.features ?? []) {
          const [fLon, fLat] = f.geometry?.coordinates ?? [];
          if (fLat == null || fLon == null) continue;
          if (f.properties?.country && !/nigeria/i.test(f.properties.country)) continue;
          // Reject town/village/city/road place nodes (e.g. "Atani" is not a hospital)
          if (f.properties?.osm_key === "place" || /^(town|village|city|hamlet|suburb|state|country|county|residential|secondary|primary|trunk)$/i.test(f.properties?.osm_value || "")) {
            continue;
          }
          const nm = f.properties?.name?.trim();
          if (!nm || nm.toLowerCase() === town.toLowerCase() || nm.toLowerCase() === state.toLowerCase()) continue;
          const dist = Math.round(haversineKm(lat, lng, fLat, fLon) * 10) / 10;
          const addr = [f.properties?.street, f.properties?.locality || f.properties?.city || town, f.properties?.state || state]
            .filter(Boolean)
            .join(", ");
          const sk = `${pr.kind}:${nm.toLowerCase()}`;
          if (dist <= 20 && !seenSpot.has(sk)) {
            seenSpot.add(sk);
            counts[pr.key]++;
            nearestSpots.push({ name: nm, kind: pr.kind, distKm: dist, address: addr, lat: fLat, lng: fLon });
          }
        }
      })
    );
    nearestSpots.sort((a, b) => a.distKm - b.distKm);
  }

  if (nearestSpots.length > 0) {
    infraCache.set(cacheKey, {
      counts: { ...counts },
      nearest: nearestSpots.slice(0, 24),
      expiresAt: Date.now() + 30 * 60_000,
    });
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
      nearest: nearestSpots.slice(0, 24),
    },
    verifiedClaimsCount: localClaims.length,
    updatedAt: new Date().toISOString(),
  });
}
