import { NextRequest, NextResponse } from "next/server";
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

  const [photonRes, geoRes, nomRes] = await Promise.allSettled([
    fetch(
      `https://photon.komoot.io/api?q=${encodeURIComponent(query)}&lat=${biasLat}&lon=${biasLng}&limit=3`,
      { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
    ),
    geoKey
      ? fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
            q
          )}&bias=proximity:${biasLng},${biasLat}&limit=3&apiKey=${geoKey}`,
          { signal: AbortSignal.timeout(4500) }
        )
      : Promise.reject(new Error("no key")),
    fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=3`,
      { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
    ),
  ]);

  if (geoRes.status === "fulfilled" && geoRes.value.ok) {
    try {
      const gj = (await geoRes.value.json()) as {
        features?: Array<{
          properties?: { lat?: number; lon?: number; formatted?: string; name?: string };
        }>;
      };
      const f = gj.features?.[0]?.properties;
      if (f?.lat !== undefined && f?.lon !== undefined) {
        return { lat: f.lat, lng: f.lon, label: f.name || f.formatted || query };
      }
    } catch {}
  }

  if (photonRes.status === "fulfilled" && photonRes.value.ok) {
    try {
      const pj = (await photonRes.value.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; city?: string; state?: string };
        }>;
      };
      const f = pj.features?.[0];
      const coords = f?.geometry?.coordinates;
      if (coords) {
        const label = [f?.properties?.name, f?.properties?.city || f?.properties?.state]
          .filter(Boolean)
          .join(", ");
        return { lat: coords[1], lng: coords[0], label: label || query };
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
      const hit = nj[0];
      if (hit?.lat && hit?.lon) {
        return {
          lat: parseFloat(hit.lat),
          lng: parseFloat(hit.lon),
          label: hit.display_name?.split(",").slice(0, 2).join(", ") || query,
        };
      }
    } catch {}
  }

  return null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fromLat = parseFloat(searchParams.get("fromLat") ?? "");
  const fromLng = parseFloat(searchParams.get("fromLng") ?? "");
  let toLat = parseFloat(searchParams.get("toLat") ?? "");
  let toLng = parseFloat(searchParams.get("toLng") ?? "");
  const toQ = (searchParams.get("toQ") ?? "").trim();
  let destinationLabel = (searchParams.get("target") ?? toQ).trim();

  if (Number.isNaN(fromLat) || Number.isNaN(fromLng)) {
    return NextResponse.json({ error: "Invalid origin coordinates" }, { status: 400 });
  }

  if ((Number.isNaN(toLat) || Number.isNaN(toLng)) && toQ) {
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
  }

  if (Number.isNaN(toLat) || Number.isNaN(toLng)) {
    return NextResponse.json({ error: "Invalid destination coordinates" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=false&alternatives=true&steps=true`,
      { signal: AbortSignal.timeout(5500) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        routes?: Array<{
          distance?: number;
          duration?: number;
          legs?: Array<{
            summary?: string;
            steps?: Array<{
              name?: string;
              distance?: number;
              maneuver?: { type?: string; modifier?: string };
            }>;
          }>;
        }>;
      };
      const route = json.routes?.[0];
      if (route?.distance !== undefined && route?.duration !== undefined) {
        const alternatives = (json.routes ?? []).slice(1, 3).map((alt, i) => ({
          label: `Bypass ${i + 1}${alt.legs?.[0]?.summary ? ` (${alt.legs[0].summary})` : ""}`,
          distanceKm: Number(((alt.distance ?? 0) / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round((alt.duration ?? 0) / 60)),
        }));
        const steps = (route.legs?.[0]?.steps ?? [])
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

        const aiGuide = toQ
          ? await generateClearDirections({
              originLabel: `${fromLat.toFixed(4)}, ${fromLng.toFixed(4)}`,
              destination: destinationLabel,
              distanceKm: Number((route.distance / 1000).toFixed(2)),
              durationMin: Math.max(1, Math.round(route.duration / 60)),
              summary: route.legs?.[0]?.summary || "",
              steps,
              alternatives,
            })
          : undefined;

        return NextResponse.json({
          engine: "OSRM Multi-Route + Groq AI",
          destination: destinationLabel,
          toLat,
          toLng,
          summary: route.legs?.[0]?.summary || "",
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
          alternatives,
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
    engine: "Geodesic Est.",
    destination: destinationLabel,
    toLat,
    toLng,
    distanceKm: Number(straightKm.toFixed(2)),
    durationMin: Math.max(1, Math.round((straightKm / 28) * 60)),
    alternatives: [],
    steps: [`Head toward ${destinationLabel} (~${straightKm.toFixed(1)} km)`],
  });
}
