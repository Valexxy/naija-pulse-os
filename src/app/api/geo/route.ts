import { NextRequest, NextResponse } from "next/server";
import { findNearestCity } from "@/lib/nigeria-nodes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") ?? "").trim();
  const qLat = parseFloat(searchParams.get("lat") ?? "");
  const qLng = parseFloat(searchParams.get("lng") ?? "");
  const geoKey = process.env.GEOAPIFY_API_KEY;

  if (query) {
    if (geoKey) {
      try {
        const gRes = await fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(query)}&filter=countrycode:ng&limit=1&apiKey=${geoKey}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (gRes.ok) {
          const gj = (await gRes.json()) as {
            features?: Array<{
              properties?: { lat?: number; lon?: number; city?: string; state?: string; street?: string; formatted?: string };
            }>;
          };
          const p = gj.features?.[0]?.properties;
          if (typeof p?.lat === "number" && typeof p?.lon === "number") {
            const nearest = findNearestCity(p.lat, p.lon);
            return NextResponse.json({
              detectedCity: p.city || nearest.name,
              street: p.street || query,
              formatted: p.formatted || query,
              country: "Nigeria",
              lat: p.lat,
              lng: p.lon,
              nearestNodeId: nearest.id,
              source: "GEOAPIFY_EXACT",
            });
          }
        }
      } catch {}
    }
    try {
      const nRes = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&countrycodes=ng&format=json&limit=1`,
        { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
      );
      if (nRes.ok) {
        const nj = (await nRes.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
        const first = nj[0];
        if (first?.lat && first?.lon) {
          const latNum = parseFloat(first.lat);
          const lngNum = parseFloat(first.lon);
          const nearest = findNearestCity(latNum, lngNum);
          return NextResponse.json({
            detectedCity: nearest.name,
            street: query,
            formatted: first.display_name || query,
            country: "Nigeria",
            lat: latNum,
            lng: lngNum,
            nearestNodeId: nearest.id,
            source: "NOMINATIM_EXACT",
          });
        }
      }
    } catch {}
  }

  if (!Number.isNaN(qLat) && !Number.isNaN(qLng)) {
    const nearest = findNearestCity(qLat, qLng);
    let street = "";
    let formatted = "";
    let building = "";
    const osmBldgQuery = `[out:json][timeout:4];nwr(around:120,${qLat},${qLng})["name"];out center 5;`;
    const [geoRevRes, osmRevRes] = await Promise.allSettled([
      geoKey
        ? fetch(
            `https://api.geoapify.com/v1/geocode/reverse?lat=${qLat}&lon=${qLng}&apiKey=${geoKey}`,
            { signal: AbortSignal.timeout(3500) }
          )
        : Promise.reject(new Error("no key")),
      fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(osmBldgQuery)}`, {
        signal: AbortSignal.timeout(3800),
      }),
    ]);

    if (geoRevRes.status === "fulfilled" && geoRevRes.value.ok) {
      try {
        const rj = (await geoRevRes.value.json()) as {
          features?: Array<{
            properties?: {
              name?: string;
              housenumber?: string;
              street?: string;
              suburb?: string;
              city?: string;
              formatted?: string;
            };
          }>;
        };
        const rp = rj.features?.[0]?.properties;
        building = [rp?.name, rp?.housenumber].filter(Boolean).join(" ");
        street = [rp?.street, rp?.suburb].filter(Boolean).join(", ");
        formatted = rp?.formatted || "";
      } catch {}
    }

    if (!building && osmRevRes.status === "fulfilled" && osmRevRes.value.ok) {
      try {
        const oj = (await osmRevRes.value.json()) as {
          elements?: Array<{ tags?: { name?: string; "addr:street"?: string } }>;
        };
        const firstNamed = oj.elements?.find((e) => e.tags?.name && !/^\d+$/.test(e.tags.name));
        if (firstNamed?.tags?.name) {
          building = firstNamed.tags.name;
          if (!street && firstNamed.tags["addr:street"]) street = firstNamed.tags["addr:street"];
        }
      } catch {}
    }

    return NextResponse.json({
      detectedCity: nearest.name,
      building: building || street || nearest.name,
      street,
      formatted: formatted || [building, street, nearest.name].filter(Boolean).join(", "),
      country: nearest.region === "NIGERIA" ? "Nigeria" : "Diaspora",
      lat: qLat,
      lng: qLng,
      nearestNodeId: nearest.id,
      source: "BROWSER_GPS",
    });
  }

  try {
    const fwd = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "";
    const clientIp = fwd.split(",")[0].trim();
    const ipUrl =
      clientIp && !/^(127\.|10\.|192\.168\.|::1)/.test(clientIp)
        ? `https://ipwho.is/${encodeURIComponent(clientIp)}`
        : "https://ipwho.is/";
    const res = await fetch(ipUrl, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) throw new Error("ipwho.is failed");
    const data = (await res.json()) as {
      success?: boolean;
      city?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
    };
    if (data.success && typeof data.latitude === "number" && typeof data.longitude === "number") {
      const nearest = findNearestCity(data.latitude, data.longitude);
      return NextResponse.json({
        detectedCity: data.city || nearest.name,
        country: data.country || "Nigeria",
        lat: data.latitude,
        lng: data.longitude,
        nearestNodeId: nearest.id,
        source: "IP_GEO",
      });
    }
  } catch {
    // fallback to Lagos HQ
  }

  return NextResponse.json({
    detectedCity: "Lagos",
    country: "Nigeria",
    lat: 6.5244,
    lng: 3.3792,
    nearestNodeId: "lagos",
    source: "DEFAULT_NG_HQ",
  });
}
