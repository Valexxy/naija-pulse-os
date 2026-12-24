import { NextRequest, NextResponse } from "next/server";
import * as turf from "@turf/turf";
import { generateClearDirections } from "@/lib/agentic-ai";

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

async function geocodeDestination(
  query: string,
  biasLat: number,
  biasLng: number
): Promise<{ lat: number; lng: number; label: string } | null> {
  const q = /nigeria/i.test(query) ? query : `${query}, Nigeria`;
  const geoKey = process.env.GEOAPIFY_API_KEY;
  const vb = `${(biasLng - 0.35).toFixed(4)},${(biasLat + 0.35).toFixed(4)},${(biasLng + 0.35).toFixed(4)},${(biasLat - 0.35).toFixed(4)}`;

  const [photonRes, geoRes, nomRes] = await Promise.allSettled([
    fetch(
      `https://photon.komoot.io/api?q=${encodeURIComponent(query)}&lat=${biasLat}&lon=${biasLng}&limit=5`,
      { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
    ),
    geoKey
      ? fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
            q
          )}&bias=proximity:${biasLng},${biasLat}&limit=5&apiKey=${geoKey}`,
          { signal: AbortSignal.timeout(4500) }
        )
      : Promise.reject(new Error("no key")),
    fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&countrycodes=ng&viewbox=${vb}&limit=5&format=json`,
      { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
    ),
  ]);

  const candidates: Array<{ lat: number; lng: number; label: string; distKm: number }> = [];

  if (geoRes.status === "fulfilled" && geoRes.value.ok) {
    try {
      const gj = (await geoRes.value.json()) as {
        features?: Array<{
          properties?: { lat?: number; lon?: number; formatted?: string; name?: string };
        }>;
      };
      for (const feat of gj.features ?? []) {
        const f = feat.properties;
        if (f?.lat !== undefined && f?.lon !== undefined) {
          candidates.push({
            lat: f.lat,
            lng: f.lon,
            label: f.name || f.formatted || query,
            distKm: haversineKm(biasLat, biasLng, f.lat, f.lon),
          });
        }
      }
    } catch {}
  }

  if (photonRes.status === "fulfilled" && photonRes.value.ok) {
    try {
      const pj = (await photonRes.value.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; city?: string; state?: string; countrycode?: string };
        }>;
      };
      for (const f of pj.features ?? []) {
        if (f.properties?.countrycode && f.properties.countrycode !== "NG") continue;
        const coords = f.geometry?.coordinates;
        if (coords) {
          const label = [f.properties?.name, f.properties?.city || f.properties?.state]
            .filter(Boolean)
            .join(", ");
          candidates.push({
            lat: coords[1],
            lng: coords[0],
            label: label || query,
            distKm: haversineKm(biasLat, biasLng, coords[1], coords[0]),
          });
        }
      }
    } catch {}
  }

  if (nomRes.status === "fulfilled" && nomRes.value.ok) {
    try {
      const nj = (await nomRes.value.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      for (const hit of nj ?? []) {
        if (hit?.lat && hit?.lon) {
          const lat = parseFloat(hit.lat);
          const lng = parseFloat(hit.lon);
          candidates.push({
            lat,
            lng,
            label: hit.display_name?.split(",").slice(0, 2).join(", ") || query,
            distKm: haversineKm(biasLat, biasLng, lat, lng),
          });
        }
      }
    } catch {}
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.distKm - b.distKm);
  const best = candidates[0];
  return { lat: best.lat, lng: best.lng, label: best.label };
}

interface OsrmRoute {
  distance?: number;
  duration?: number;
  geometry?: { type: "LineString"; coordinates: Array<[number, number]> };
  legs?: Array<{
    summary?: string;
    steps?: Array<{
      name?: string;
      distance?: number;
      maneuver?: { type?: string; modifier?: string };
    }>;
  }>;
}

function formatSteps(route: OsrmRoute): string[] {
  return (route.legs ?? [])
    .flatMap((l) => l.steps ?? [])
    .slice(0, 15)
    .map((s) => {
      const action = [s.maneuver?.type, s.maneuver?.modifier]
        .filter(Boolean)
        .join(" ")
        .replace(/^depart$/i, "Start")
        .replace(/^arrive$/i, "Arrive at destination");
      const road = s.name ? `onto ${s.name}` : "";
      const dist =
        s.distance && s.distance >= 1000
          ? `(${(s.distance / 1000).toFixed(1)} km)`
          : s.distance && s.distance > 0
            ? `(${Math.round(s.distance)} m)`
            : "";
      return `${action} ${road} ${dist}`.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fromLat = parseFloat(searchParams.get("fromLat") ?? "");
  const fromLng = parseFloat(searchParams.get("fromLng") ?? "");
  let toLat = parseFloat(searchParams.get("toLat") ?? "");
  let toLng = parseFloat(searchParams.get("toLng") ?? "");
  const avoidLat = parseFloat(searchParams.get("avoidLat") ?? "");
  const avoidLng = parseFloat(searchParams.get("avoidLng") ?? "");
  const avoidName = (searchParams.get("avoidName") ?? "").trim();
  const toQ = (searchParams.get("toQ") ?? searchParams.get("to") ?? "").trim();
  let destinationLabel = (searchParams.get("target") ?? toQ).trim();

  if (Number.isNaN(fromLat) || Number.isNaN(fromLng)) {
    return NextResponse.json({ error: "Invalid origin coordinates" }, { status: 400 });
  }

  // If user clicked "Re-route around Hold-up" without typing a destination,
  // compute a destination 2.5km past the bottleneck along the corridor bearing.
  if (Number.isNaN(toLat) || Number.isNaN(toLng)) {
    if (toQ) {
      const resolved = await geocodeDestination(toQ, fromLat, fromLng);
      if (!resolved) {
        return NextResponse.json(
          { error: `Could not locate "${toQ}" on OpenStreetMap` },
          { status: 404 }
        );
      }
      toLat = resolved.lat;
      toLng = resolved.lng;
      destinationLabel = resolved.label;
    } else if (!Number.isNaN(avoidLat) && !Number.isNaN(avoidLng)) {
      const brg = turf.bearing(turf.point([fromLng, fromLat]), turf.point([avoidLng, avoidLat]));
      const past = turf.destination(turf.point([avoidLng, avoidLat]), 2.5, brg, { units: "kilometers" });
      toLng = past.geometry.coordinates[0];
      toLat = past.geometry.coordinates[1];
      destinationLabel = avoidName ? `Bypass around ${avoidName}` : "Clear Bypass Corridor";
    }
  }

  if (Number.isNaN(toLat) || Number.isNaN(toLng)) {
    return NextResponse.json({ error: "Please enter a destination or select a hold-up to bypass" }, { status: 400 });
  }

  try {
    // Primary + OSRM natural alternatives
    const mainUrl = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&alternatives=true&steps=true`;

    // If avoiding a hold-up point, also compute 2 perpendicular bypass waypoints (+/- 90 deg, 1.8km offset)
    const bypassPromises: Array<Promise<OsrmRoute | null>> = [];
    if (!Number.isNaN(avoidLat) && !Number.isNaN(avoidLng)) {
      const brg = turf.bearing(turf.point([fromLng, fromLat]), turf.point([toLng, toLat]));
      for (const offsetDeg of [90, -90]) {
        const wp = turf.destination(turf.point([avoidLng, avoidLat]), 1.8, brg + offsetDeg, { units: "kilometers" });
        const [wLng, wLat] = wp.geometry.coordinates;
        const bUrl = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${wLng},${wLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;
        bypassPromises.push(
          fetch(bUrl, { signal: AbortSignal.timeout(3200) })
            .then((r) => (r.ok ? r.json() : null))
            .then((j: { routes?: OsrmRoute[] } | null) => j?.routes?.[0] ?? null)
            .catch(() => null)
        );
      }
    }

    const [res, ...extraBypasses] = await Promise.all([
      fetch(mainUrl, { signal: AbortSignal.timeout(3800) }),
      ...bypassPromises,
    ]);

    if (res.ok) {
      const json = (await res.json()) as { routes?: OsrmRoute[] };
      const allRoutes = json.routes ?? [];
      const route = allRoutes[0];
      if (route?.distance !== undefined && route?.duration !== undefined) {
        const combinedAlts: Array<{
          label: string;
          distanceKm: number;
          durationMin: number;
          coords: Array<[number, number]>;
          steps: string[];
          avoidsBottleneck: boolean;
        }> = [];

        allRoutes.slice(1, 3).forEach((alt, i) => {
          combinedAlts.push({
            label: `Bypass ${i + 1}${alt.legs?.[0]?.summary ? ` (${alt.legs[0].summary})` : ""}`,
            distanceKm: Number(((alt.distance ?? 0) / 1000).toFixed(2)),
            durationMin: Math.max(1, Math.round((alt.duration ?? 0) / 60)),
            coords: alt.geometry?.coordinates ?? [],
            steps: formatSteps(alt),
            avoidsBottleneck: true,
          });
        });

        extraBypasses.forEach((bp, i) => {
          if (!bp || bp.distance === undefined || bp.duration === undefined) return;
          combinedAlts.push({
            label: `Smart Detour ${i + 1}${bp.legs?.[0]?.summary ? ` (${bp.legs[0].summary})` : ""}`,
            distanceKm: Number((bp.distance / 1000).toFixed(2)),
            durationMin: Math.max(1, Math.round(bp.duration / 60)),
            coords: bp.geometry?.coordinates ?? [],
            steps: formatSteps(bp),
            avoidsBottleneck: true,
          });
        });

        // Sort alternatives by fastest duration
        combinedAlts.sort((a, b) => a.durationMin - b.durationMin);

        const steps = formatSteps(route);
        const aiGuide = destinationLabel
          ? await Promise.race([
              generateClearDirections({
                originLabel: `${fromLat.toFixed(4)}, ${fromLng.toFixed(4)}`,
                destination: destinationLabel,
                distanceKm: Number((route.distance / 1000).toFixed(2)),
                durationMin: Math.max(1, Math.round(route.duration / 60)),
                summary: route.legs?.[0]?.summary || "",
                steps,
                alternatives: combinedAlts.slice(0, 3).map((a) => ({
                  label: a.label,
                  distanceKm: a.distanceKm,
                  durationMin: a.durationMin,
                })),
              }),
              new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 2200)),
            ])
          : undefined;

        return NextResponse.json({
          engine: "OSRM + Turf.js Bypass + AI",
          destination: destinationLabel,
          destinationLabel,
          toLat,
          toLng,
          summary: route.legs?.[0]?.summary || "",
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
          geometry: route.geometry?.coordinates ?? [
            [fromLng, fromLat],
            [toLng, toLat],
          ],
          alternatives: combinedAlts.slice(0, 3),
          steps,
          aiGuide,
        });
      }
    }
  } catch {
    // fallback below
  }

  const straightKm = haversineKm(fromLat, fromLng, toLat, toLng);
  return NextResponse.json({
    engine: "Turf.js Geodesic Est.",
    destination: destinationLabel,
    destinationLabel,
    toLat,
    toLng,
    distanceKm: Number(straightKm.toFixed(2)),
    durationMin: Math.max(1, Math.round((straightKm / 28) * 60)),
    geometry: [
      [fromLng, fromLat],
      [toLng, toLat],
    ],
    alternatives: [],
    steps: [`Head toward ${destinationLabel} (~${straightKm.toFixed(1)} km)`],
  });
}
