import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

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

export interface NearbyPlaceItem {
  id: string;
  name: string;
  category: "market" | "hospital" | "school" | "church" | "bank_fuel" | "food_hotel" | "business";
  kind: string;
  address: string;
  lat: number;
  lng: number;
  distM: number;
  phone?: string;
  openingHours?: string;
  website?: string;
  googleMapsUrl: string;
  source: string;
}

const GEOAPIFY_CATS: Record<string, string> = {
  all: "commercial.supermarket,commercial.shopping_mall,healthcare.hospital,healthcare.pharmacy,education.school,education.university,religion.place_of_worship,service.financial.bank,service.vehicle.fuel,catering.restaurant,accommodation.hotel",
  market: "commercial.supermarket,commercial.shopping_mall,commercial.food_and_drink",
  hospital: "healthcare.hospital,healthcare.pharmacy,healthcare.clinic_or_praxis",
  school: "education.school,education.university,education.college",
  church: "religion.place_of_worship",
  bank_fuel: "service.financial.bank,service.financial.atm,service.vehicle.fuel",
  food_hotel: "catering.restaurant,catering.fast_food,accommodation.hotel",
};

const OVERPASS_FILTER: Record<string, string> = {
  all: `["amenity"~"marketplace|hospital|pharmacy|clinic|school|university|college|place_of_worship|bank|atm|fuel|restaurant|hotel"]`,
  market: `["amenity"~"marketplace"]`,
  hospital: `["amenity"~"hospital|pharmacy|clinic"]`,
  school: `["amenity"~"school|university|college"]`,
  church: `["amenity"="place_of_worship"]`,
  bank_fuel: `["amenity"~"bank|atm|fuel"]`,
  food_hotel: `["amenity"~"restaurant|fast_food|cafe"]`,
};

function classifyCategory(raw: string): NearbyPlaceItem["category"] {
  const s = raw.toLowerCase();
  if (/hospital|pharmacy|clinic|health|medical/.test(s)) return "hospital";
  if (/school|university|college|education/.test(s)) return "school";
  if (/worship|church|mosque|parish|cathedral|chapel|religion/.test(s)) return "church";
  if (/bank|atm|fuel|petrol|gas|financial/.test(s)) return "bank_fuel";
  if (/market|supermarket|mall|shop|commercial/.test(s)) return "market";
  if (/restaurant|food|hotel|cafe|catering|accommodation/.test(s)) return "food_hotel";
  return "business";
}

function isValidPlaceName(name: string): boolean {
  const n = name.trim();
  if (n.length < 3) return false;
  // Reject bare house/building numbers like "57", "58", "12A", "No. 4"
  if (/^(no\.?\s*)?\d+[a-z]?$/i.test(n)) return false;
  return true;
}

function normalizePlaceKind(name: string, rawKind: string): string {
  const lowerName = name.toLowerCase();
  if (/\b(uba|zenith|gtb|gtbank|access bank|first bank|fidelity|stanbic|ecobank|union bank|polaris|sterling|wema|keystone|fcmb)\b/i.test(lowerName)) {
    return "bank";
  }
  if (/\b(conoil|total|totalenergies|mobil|oando|nnpc|ardova|mrs|rainoil|petrol|filling station)\b/i.test(lowerName)) {
    return "fuel station";
  }
  const k = rawKind.toLowerCase();
  if (k === "yes" || k === "house" || k === "building") return "landmark";
  return rawKind;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.5244");
  const lng = parseFloat(searchParams.get("lng") ?? "3.3792");
  const category = (searchParams.get("category") ?? "all").toLowerCase();
  const radiusM = Math.max(1000, Math.min(20000, parseInt(searchParams.get("radiusM") ?? "6000", 10) || 6000));
  const withAi = searchParams.get("ai") === "1";
  const streetHint = (searchParams.get("street") ?? "").trim();

  const geoKey = process.env.GEOAPIFY_API_KEY;
  const geoCats = GEOAPIFY_CATS[category] ?? GEOAPIFY_CATS.all;
  const osmFilter = OVERPASS_FILTER[category] ?? OVERPASS_FILTER.all;

  const geoUrl = geoKey
    ? `https://api.geoapify.com/v2/places?categories=${geoCats}&filter=circle:${lng},${lat},${radiusM}&bias=proximity:${lng},${lat}&limit=45&apiKey=${geoKey}`
    : "";
  const geoRevUrl = geoKey
    ? `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${geoKey}`
    : "";
  const overpassQuery = `[out:json][timeout:8];(node(around:${radiusM},${lat},${lng})${osmFilter}["name"];way(around:${radiusM},${lat},${lng})${osmFilter}["name"];);out center 60;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;
  const kumiUrl = `https://overpass.kumi.systems/api/interpreter?data=${encodeURIComponent(overpassQuery)}`;
  const photonRevUrl = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=25`;
  const wikiGeoUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=${Math.min(10000, radiusM)}&gslimit=20&format=json`;

  const [geoRes, geoRevRes, osmRes, kumiRes, photonRes, wikiRes] = await Promise.allSettled([
    geoUrl ? fetch(geoUrl, { signal: AbortSignal.timeout(4500) }) : Promise.reject(new Error("no key")),
    geoRevUrl ? fetch(geoRevUrl, { signal: AbortSignal.timeout(3500) }) : Promise.reject(new Error("no key")),
    fetch(overpassUrl, { signal: AbortSignal.timeout(6000) }),
    fetch(kumiUrl, { signal: AbortSignal.timeout(6000) }),
    fetch(photonRevUrl, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "NaijaPulseOS/3.0" } }),
    fetch(wikiGeoUrl, { signal: AbortSignal.timeout(5000) }),
  ]);

  let streetContext = streetHint;
  if (!streetContext && geoRevRes.status === "fulfilled" && geoRevRes.value.ok) {
    try {
      const rj = (await geoRevRes.value.json()) as {
        features?: Array<{ properties?: { street?: string; suburb?: string; city?: string; state?: string; formatted?: string } }>;
      };
      const rp = rj.features?.[0]?.properties;
      streetContext = [rp?.street, rp?.suburb, rp?.city].filter(Boolean).join(", ") || rp?.formatted || "";
    } catch {}
  }

  const map = new Map<string, NearbyPlaceItem>();

  if (geoRes.status === "fulfilled" && geoRes.value.ok) {
    try {
      const gj = (await geoRes.value.json()) as {
        features?: Array<{
          properties?: {
            name?: string;
            formatted?: string;
            street?: string;
            suburb?: string;
            categories?: string[];
            lat?: number;
            lon?: number;
            contact?: { phone?: string };
            website?: string;
            opening_hours?: string;
          };
        }>;
      };
      for (const f of gj.features ?? []) {
        const p = f.properties;
        const name = (p?.name || "").trim();
        if (!name || !isValidPlaceName(name) || p?.lat === undefined || p?.lon === undefined) continue;
        const key = name.toLowerCase();
        if (map.has(key)) continue;
        const cats = (p.categories ?? []).join(" ");
        const cat = classifyCategory(`${cats} ${name}`);
        const rawKind = p.categories?.[0]?.split(".").pop() || cat;
        map.set(key, {
          id: `geo-${key.slice(0, 12)}-${p.lat.toFixed(4)}`,
          name,
          category: cat,
          kind: normalizePlaceKind(name, rawKind),
          address: p.formatted || p.street || p.suburb || "Nearby",
          lat: p.lat,
          lng: p.lon,
          distM: haversineMeters(lat, lng, p.lat, p.lon),
          phone: p.contact?.phone,
          openingHours: p.opening_hours,
          website: p.website,
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`,
          source: "Geoapify OSM",
        });
      }
    } catch {}
  }

  const parseOsmElements = async (res: PromiseSettledResult<Response>, sourceLabel: string) => {
    if (res.status !== "fulfilled" || !res.value.ok) return;
    try {
      const oj = (await res.value.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      for (const el of oj.elements ?? []) {
        const name = el.tags?.name?.trim();
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (!name || !isValidPlaceName(name) || elLat === undefined || elLng === undefined) continue;
        const key = name.toLowerCase();
        if (map.has(key)) continue;
        const rawKind = el.tags?.amenity || el.tags?.shop || "place";
        const cat = classifyCategory(`${rawKind} ${name}`);
        map.set(key, {
          id: `osm-${el.id}`,
          name,
          category: cat,
          kind: normalizePlaceKind(name, rawKind),
          address: el.tags?.["addr:street"] || el.tags?.["addr:city"] || "OpenStreetMap Pin",
          lat: elLat,
          lng: elLng,
          distM: haversineMeters(lat, lng, elLat, elLng),
          phone: el.tags?.phone || el.tags?.["contact:phone"] || el.tags?.["contact:whatsapp"],
          openingHours: el.tags?.opening_hours,
          website: el.tags?.website,
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${elLat},${elLng}`,
          source: sourceLabel,
        });
      }
    } catch {}
  };

  await parseOsmElements(osmRes, "OpenStreetMap");
  await parseOsmElements(kumiRes, "OpenStreetMap");

  if (photonRes.status === "fulfilled" && photonRes.value.ok) {
    try {
      const pj = (await photonRes.value.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; street?: string; city?: string; osm_key?: string; osm_value?: string };
        }>;
      };
      for (const f of pj.features ?? []) {
        const p = f.properties;
        const coords = f.geometry?.coordinates;
        const osmKey = (p?.osm_key || "").toLowerCase();
        const osmVal = (p?.osm_value || "").toLowerCase();
        // Only accept real POIs from Photon, never bare house numbers, generic buildings ("yes"), or bare roads/landuse
        if (!["amenity", "shop", "tourism", "leisure", "healthcare", "office", "craft"].includes(osmKey)) continue;
        if (osmVal === "yes" || osmVal === "house") continue;
        const name = (p?.name || "").trim();
        if (!name || !isValidPlaceName(name) || !coords) continue;
        const key = name.toLowerCase();
        if (map.has(key)) continue;
        const kind = normalizePlaceKind(name, p?.osm_value || "place");
        const cat = classifyCategory(`${kind} ${name}`);
        if (category !== "all" && cat !== category) continue;
        map.set(key, {
          id: `ph-${key.slice(0, 12)}-${coords[1].toFixed(4)}`,
          name,
          category: cat,
          kind,
          address: [p?.street, p?.city].filter(Boolean).join(", ") || "Photon OSM",
          lat: coords[1],
          lng: coords[0],
          distM: haversineMeters(lat, lng, coords[1], coords[0]),
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${coords[1]},${coords[0]}`,
          source: "Photon OSM",
        });
      }
    } catch {}
  }

  if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
    try {
      const wj = (await wikiRes.value.json()) as {
        query?: { geosearch?: Array<{ title: string; lat: number; lon: number; dist: number }> };
      };
      for (const w of wj.query?.geosearch ?? []) {
        const key = w.title.toLowerCase();
        if (map.has(key)) continue;
        const cat = classifyCategory(w.title);
        if (category !== "all" && cat !== category) continue;
        map.set(key, {
          id: `wk-${key.slice(0, 12)}`,
          name: w.title,
          category: cat,
          kind: cat === "business" ? "landmark" : cat,
          address: "Verified Landmark / Institution",
          lat: w.lat,
          lng: w.lon,
          distM: Math.round(w.dist),
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lon}`,
          source: "Wikipedia Geo",
        });
      }
    } catch {}
  }

  const places = Array.from(map.values())
    .sort((a, b) => a.distM - b.distM)
    .slice(0, 60);

  let aiSummary = "";
  if (withAi && places.length > 0) {
    const sample = places.slice(0, 10).map((p) => `${p.name} (${p.kind}, ${p.distM}m${p.phone ? `, tel:${p.phone}` : ""})`);
    const ai = await callGroq(
      "You are a Nigerian local business & services AI guide. Summarize the user's current street/area and the real verified nearby places in 2-3 clear, practical sentences.",
      `User street/area: ${streetContext || `(${lat}, ${lng})`}. Found ${places.length} verified places: ${sample.join("; ")}`,
      { model: "qwen/qwen3.8-27b", maxTokens: 160, temperature: 0.2 }
    );
    aiSummary =
      ai ||
      `Near ${streetContext || "your location"}: found ${places.length} verified places within ${(radiusM / 1000).toFixed(1)} km — closest is ${places[0].name} (${places[0].kind}, ${places[0].distM}m away).`;
  }

  return NextResponse.json(
    {
      count: places.length,
      streetContext,
      places,
      aiSummary,
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
