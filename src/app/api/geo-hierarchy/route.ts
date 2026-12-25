import { NextRequest, NextResponse } from "next/server";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";

export const dynamic = "force-dynamic";

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.5244");
  const lng = parseFloat(searchParams.get("lng") ?? "3.3792");
  const stateParam = (searchParams.get("state") ?? "").trim();
  const radiusKm = Math.max(1, Math.min(100, parseFloat(searchParams.get("radiusKm") ?? "9") || 9));
  const areaMeters = Math.round(radiusKm * 1000);
  const roadMeters = Math.min(5000, Math.round(areaMeters * 0.4));

  const stateDef = NIGERIA_37_STATES.find(
    (s) => s.name.toLowerCase() === stateParam.toLowerCase()
  );
  const stateLat = stateDef?.lat ?? lat;
  const stateLng = stateDef?.lng ?? lng;

  // Query Overpass for:
  // 1) All towns, cities & LGAs in the active state
  // 2) All areas (suburbs, neighbourhoods, quarters, villages, markets, streets) around current town/pinpoint
  const townsQuery = `[out:json][timeout:6];(node(around:65000,${stateLat},${stateLng})["place"~"city|town"];relation(around:65000,${stateLat},${stateLng})["boundary"="administrative"]["admin_level"="6"];);out center 80;`;
  const areasQuery = `[out:json][timeout:6];(node(around:${areaMeters},${lat},${lng})["place"~"suburb|neighbourhood|quarter|village|hamlet|locality"];way(around:${roadMeters},${lat},${lng})["highway"]["name"];node(around:${Math.min(15000, areaMeters)},${lat},${lng})["amenity"~"marketplace|bus_station|university|hospital|college|school|fuel|bank|atm|pharmacy"]["name"];);out center 120;`;

  const geoKey = process.env.GEOAPIFY_API_KEY;
  const geoRadius = Math.min(15000, areaMeters);
  const geoPlacesUrl = geoKey
    ? `https://api.geoapify.com/v2/places?categories=commercial.supermarket,commercial.shopping_mall,healthcare.hospital,healthcare.pharmacy,service.vehicle.fuel,service.financial.bank,education.university,education.school,public_transport&filter=circle:${lng},${lat},${geoRadius}&bias=proximity:${lng},${lat}&limit=35&apiKey=${geoKey}`
    : "";
  const photonUrl = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=15`;
  const wikiGeoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=${Math.min(10000, areaMeters)}&gslimit=15&format=json`;

  const [townsRes, areasRes, geoRes, photonRes, wikiRes] = await Promise.allSettled([
    fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(townsQuery)}`, {
      signal: AbortSignal.timeout(5500),
    }),
    fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(areasQuery)}`, {
      signal: AbortSignal.timeout(5500),
    }),
    geoPlacesUrl
      ? fetch(geoPlacesUrl, { signal: AbortSignal.timeout(5500) })
      : Promise.reject(new Error("no geo key")),
    fetch(photonUrl, {
      signal: AbortSignal.timeout(5500),
      headers: { "User-Agent": "NaijaPulseOS/3.0" },
    }),
    fetch(wikiGeoUrl, {
      signal: AbortSignal.timeout(5500),
    }),
  ]);

  const townsMap = new Map<string, { name: string; lat?: number; lng?: number; kind: string }>();

  // Seed with state's known towns/capital first
  if (stateDef) {
    townsMap.set(stateDef.capital.toLowerCase(), {
      name: stateDef.capital,
      lat: stateDef.lat,
      lng: stateDef.lng,
      kind: "capital",
    });
    for (const t of stateDef.towns ?? []) {
      if (!townsMap.has(t.toLowerCase())) {
        townsMap.set(t.toLowerCase(), { name: t, kind: "town" });
      }
    }
  }

  if (townsRes.status === "fulfilled" && townsRes.value.ok) {
    try {
      const tj = (await townsRes.value.json()) as {
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: { name?: string; place?: string; admin_level?: string };
        }>;
      };
      for (const el of tj.elements ?? []) {
        const rawName = el.tags?.name?.trim();
        if (!rawName) continue;
        const cleanName = rawName.replace(/\s+Local Government Area$/i, "").trim();
        const key = cleanName.toLowerCase();
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        const kind = el.tags?.admin_level === "6" ? "lga" : el.tags?.place ?? "town";
        if (!townsMap.has(key)) {
          townsMap.set(key, { name: cleanName, lat: elLat, lng: elLng, kind });
        } else if (elLat && elLng && !townsMap.get(key)?.lat) {
          townsMap.set(key, { name: cleanName, lat: elLat, lng: elLng, kind });
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  const areasMap = new Map<
    string,
    {
      name: string;
      lat: number;
      lng: number;
      kind: string;
      category: string;
      distM: number;
      phone?: string;
      openingHours?: string;
    }
  >();

  const toCategory = (kind: string): string => {
    if (kind === "marketplace" || kind === "bus_station") return "market";
    if (kind === "hospital" || kind === "pharmacy") return "hospital";
    if (kind === "fuel" || kind === "bank" || kind === "atm") return "fuel_bank";
    if (kind === "university" || kind === "college" || kind === "school") return "campus";
    if (kind === "street") return "street";
    return "area";
  };

  if (areasRes.status === "fulfilled" && areasRes.value.ok) {
    try {
      const aj = (await areasRes.value.json()) as {
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: {
            name?: string;
            place?: string;
            highway?: string;
            amenity?: string;
            phone?: string;
            "contact:phone"?: string;
            "contact:whatsapp"?: string;
            opening_hours?: string;
          };
        }>;
      };
      for (const el of aj.elements ?? []) {
        const nm = el.tags?.name?.trim();
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (!nm || nm.length < 3 || /^(no\.?\s*)?\d+[a-z]?$/i.test(nm) || elLat === undefined || elLng === undefined) continue;
        const key = nm.toLowerCase();
        if (areasMap.has(key)) continue;
        const kind = el.tags?.place
          ? el.tags.place
          : el.tags?.amenity
            ? el.tags.amenity
            : el.tags?.highway
              ? "street"
              : "area";
        const phone =
          el.tags?.phone || el.tags?.["contact:phone"] || el.tags?.["contact:whatsapp"] || undefined;
        const openingHours = el.tags?.opening_hours || undefined;
        areasMap.set(key, {
          name: nm,
          lat: elLat,
          lng: elLng,
          kind,
          category: toCategory(kind),
          distM: haversineMeters(lat, lng, elLat, elLng),
          phone,
          openingHours,
        });
      }
    } catch {
      // ignore parse errors
    }
  }

  // 2. Geoapify Places API (reliable OSM POI fallback/enrichment across all Nigerian towns)
  if (geoRes.status === "fulfilled" && geoRes.value.ok) {
    try {
      const gj = (await geoRes.value.json()) as {
        features?: Array<{
          properties?: {
            name?: string;
            street?: string;
            suburb?: string;
            categories?: string[];
            lat?: number;
            lon?: number;
            contact?: { phone?: string };
            opening_hours?: string;
          };
        }>;
      };
      for (const f of gj.features ?? []) {
        const p = f.properties;
        const nm = (p?.name || p?.street || p?.suburb || "").trim();
        if (!nm || p?.lat === undefined || p?.lon === undefined) continue;
        const key = nm.toLowerCase();
        if (areasMap.has(key)) continue;
        const cats = (p.categories ?? []).join(" ");
        const kind = cats.includes("hospital")
          ? "hospital"
          : cats.includes("pharmacy")
            ? "pharmacy"
            : cats.includes("fuel")
              ? "fuel"
              : cats.includes("bank")
                ? "bank"
                : cats.includes("marketplace") || cats.includes("supermarket")
                  ? "marketplace"
                  : cats.includes("university") || cats.includes("school")
                    ? "school"
                    : p.street && !p.name
                      ? "street"
                      : "area";
        areasMap.set(key, {
          name: nm,
          lat: p.lat,
          lng: p.lon,
          kind,
          category: toCategory(kind),
          distM: haversineMeters(lat, lng, p.lat, p.lon),
          phone: p.contact?.phone,
          openingHours: p.opening_hours,
        });
      }
    } catch {}
  }

  // 3. Photon (Komoot OSM) reverse street & locality lookup
  if (photonRes.status === "fulfilled" && photonRes.value.ok) {
    try {
      const pj = (await photonRes.value.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; street?: string; district?: string; osm_value?: string };
        }>;
      };
      for (const f of pj.features ?? []) {
        const p = f.properties;
        const coords = f.geometry?.coordinates;
        const nm = (p?.name || p?.street || p?.district || "").trim();
        if (!nm || !coords) continue;
        const key = nm.toLowerCase();
        if (areasMap.has(key)) continue;
        const kind = p?.street && !p?.name ? "street" : p?.osm_value || "area";
        areasMap.set(key, {
          name: nm,
          lat: coords[1],
          lng: coords[0],
          kind,
          category: p?.street ? "street" : toCategory(kind),
          distM: haversineMeters(lat, lng, coords[1], coords[0]),
        });
      }
    } catch {}
  }

  // 4. Wikipedia Geosearch nearby landmarks
  if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
    try {
      const wj = (await wikiRes.value.json()) as {
        query?: { geosearch?: Array<{ title: string; lat: number; lon: number; dist: number }> };
      };
      for (const w of wj.query?.geosearch ?? []) {
        const key = w.title.toLowerCase();
        if (areasMap.has(key)) continue;
        areasMap.set(key, {
          name: w.title,
          lat: w.lat,
          lng: w.lon,
          kind: "landmark",
          category: "area",
          distM: Math.round(w.dist),
        });
      }
    } catch {}
  }

  const towns = Array.from(townsMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  const areas = Array.from(areasMap.values())
    .filter((a) => a.name.trim().length >= 3 && !/^(no\.?\s*)?\d+[a-z]?$/i.test(a.name.trim()))
    .sort((a, b) => a.distM - b.distM)
    .slice(0, 80);

  return NextResponse.json(
    {
      state: stateDef?.name ?? stateParam,
      towns,
      areas,
    },
    {
      headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
    }
  );
}
