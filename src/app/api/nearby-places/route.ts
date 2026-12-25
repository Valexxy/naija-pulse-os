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
  category: "market" | "hospital" | "school" | "church" | "bank_fuel" | "food_hotel" | "business" | "emergency";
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
  is247?: boolean;
}

const GEOAPIFY_CATS: Record<string, string> = {
  all: "commercial.supermarket,commercial.shopping_mall,healthcare.hospital,healthcare.pharmacy,education.school,education.university,religion.place_of_worship,service.financial.bank,service.vehicle.fuel,catering.restaurant,accommodation.hotel",
  market: "commercial.supermarket,commercial.shopping_mall,commercial.food_and_drink",
  hospital: "healthcare.hospital,healthcare.pharmacy,healthcare.clinic_or_praxis",
  school: "education.school,education.university,education.college",
  church: "religion.place_of_worship",
  bank_fuel: "service.financial.bank,service.financial.atm,service.vehicle.fuel",
  food_hotel: "catering.restaurant,catering.fast_food,accommodation.hotel",
  // 24/7 essential services
  emergency: "healthcare.hospital,healthcare.pharmacy,healthcare.clinic_or_praxis,service.police",
  pharmacy: "healthcare.pharmacy",
  clinic: "healthcare.clinic_or_praxis",
  fuel: "service.vehicle.fuel,service.financial.bank,service.financial.atm",  // fuel + banks near fuel
};

const OVERPASS_CATS: Record<string, string> = {
  all: `["amenity"~"marketplace|hospital|pharmacy|clinic|doctors|police|fire_station|school|university|college|place_of_worship|bank|atm|fuel|restaurant|hotel"]`,
  market: `["amenity"~"marketplace"]`,
  hospital: `["amenity"~"hospital|pharmacy|clinic|doctors"]`,
  school: `["amenity"~"school|university|college"]`,
  church: `["amenity"="place_of_worship"]`,
  bank_fuel: `["amenity"~"bank|atm|fuel"]`,
  food_hotel: `["amenity"~"restaurant|fast_food|cafe"]`,
  // 24/7 essential services
  emergency: `["amenity"~"hospital|pharmacy|clinic|doctors|police|fire_station"]`,
  pharmacy: `["amenity"="pharmacy"]`,
  clinic: `["amenity"="clinic"]`,
  fuel: `["amenity"~"fuel|bank|atm"]`,
};

// Check if a place name/tags suggests 24/7 operation
const IS_247 = /open.*24|always|24.*hour|24\/7|round.*clock/i;
const NOT_247 = /closed.*monday|closed.*tuesday|closed.*wednesday|closed.*thursday|closed.*friday/i;

// Check if a place name/tags suggests 24/7 operation
const isLikely247 = (name: string, tags?: Record<string, string>): boolean => {
  const n = name.toLowerCase();
  // Hospital, pharmacy, police, fire station are typically 24/7 in Nigeria
  if (/hospital|clinic|health|medical|doctors/i.test(n)) return true;
  if (/pharmacy|pharm|chemist/i.test(n)) return true;
  if (/police|fire station|emergency|ambulance|nscdc|frsc/i.test(n)) return true;
  // Major markets with specific hours
  if (/laro|main market|central market|city market/i.test(n)) return false; // not 24/7
  if (/fuel|filling|petrol|oil/i.test(n)) return true; // most fuel stations 24/7
  if (/bank|atm/i.test(n)) return true; // banks & ATMs always available
  // Check tags for explicit hours
  if (tags?.opening_hours) {
    if (IS_247.test(tags.opening_hours)) return true;
    if (NOT_247.test(tags.opening_hours)) return false;
  }
  return false;
};

function classifyCategory(raw: string): NearbyPlaceItem["category"] {
  const s = raw.toLowerCase();
  if (/hospital|pharmacy|clinic|health|medical/i.test(s)) return "hospital";
  if (/school|university|college|education/i.test(s)) return "school";
  if (/worship|church|mosque|parish|cathedral|chapel|religion/i.test(s)) return "church";
  if (/bank|atm|fuel|petrol|gas|financial/i.test(s)) return "bank_fuel";
  if (/market|supermarket|mall|shop|commercial/i.test(s)) return "market";
  if (/restaurant|food|hotel|cafe|catering|accommodation/i.test(s)) return "food_hotel";
  if (/pharmacy/i.test(s)) return "hospital"; // treat pharmacy as hospital for category
  if (/emergency/i.test(s)) return "hospital";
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

const nearbyCache = new Map<string, { ts: number; payload: Record<string, unknown> }>();
const NEARBY_CACHE_TTL = 5 * 60 * 1000;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.5244");
  const lng = parseFloat(searchParams.get("lng") ?? "3.3792");
  const category = (searchParams.get("category") ?? "all").toLowerCase();
  const only247 = searchParams.get("only247") === "1";
  const emergencyOnly = searchParams.get("emergency") === "1";
  const requestedRadius = parseInt(searchParams.get("radiusM") ?? "6000", 10) || 6000;
  const radiusM = Math.max(only247 || emergencyOnly ? 6000 : 1000, Math.min(20000, requestedRadius));
  const withAi = searchParams.get("ai") === "1";
  const streetHint = (searchParams.get("street") ?? "").trim();

  const cacheKey = `${lat.toFixed(3)}:${lng.toFixed(3)}:${category}:${radiusM}:${only247 ? 1 : 0}:${emergencyOnly ? 1 : 0}:${withAi ? 1 : 0}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < NEARBY_CACHE_TTL) {
    return NextResponse.json({ ...cached.payload, fromCache: true });
  }

  const geoKey = process.env.GEOAPIFY_API_KEY;
  const geoCats = GEOAPIFY_CATS[category] ?? GEOAPIFY_CATS.all;
  const osmFilter = OVERPASS_CATS[category] ?? OVERPASS_CATS.all;

  const geoUrl = geoKey
    ? `https://api.geoapify.com/v2/places?categories=${geoCats}&filter=circle:${lng},${lat},${radiusM}&bias=proximity:${lng},${lat}&limit=45&apiKey=${geoKey}`
    : "";
  const geoRevUrl = geoKey
    ? `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${geoKey}`
    : "";

  // --- Ground-truth source URLs with mirrors (resilient to 429 / timeouts) ---
  const osmQuery = `[out:json][timeout:10];(node(around:${radiusM},${lat},${lng})${osmFilter}["name"];way(around:${radiusM},${lat},${lng})${osmFilter}["name"];);out center 80;`;
  const osmDataEnc = encodeURIComponent(osmQuery);
  const osmMirrorUrls = [
    `https://overpass-api.de/api/interpreter?data=${osmDataEnc}`,
    `https://overpass.kumi.systems/api/interpreter?data=${osmDataEnc}`,
    `https://overpass.private.coffee/api/interpreter?data=${osmDataEnc}`,
    `https://maps.overpass-api.de/api/interpreter?data=${osmDataEnc}`,
  ];
  const wikiQuery = `action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=${Math.min(10000, radiusM)}&gslimit=25&format=json`;
  const wikiMirrorUrls = [
    `https://en.wikipedia.org/w/api.php?${wikiQuery}`,
    `https://en.m.wikipedia.org/w/api.php?${wikiQuery}`,
  ];
  const photonUrls = [`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=25`];
  const UA = { "User-Agent": "NaijaPulseOS/4.0 (Nigerian local-intel; open-source)" };

  // Fetch the first URL in the list that returns 200; fall through mirrors on 4xx/5xx/timeout.
  const fetchFirstOk = async (
    urls: string[],
    timeoutMs = 8000,
    extraHeaders: Record<string, string> = {},
  ): Promise<{ json: any; url: string } | null> => {
    for (const u of urls) {
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), headers: { ...UA, ...extraHeaders } });
        if (r.ok) return { json: await r.json(), url: u };
      } catch {
        /* try next mirror */
      }
    }
    return null;
  };

  const [geoHit, geoRevHit, osmHit, photonHit, wikiHit] = await Promise.all([
    geoUrl ? fetchFirstOk([geoUrl], 6000) : null,
    geoRevUrl ? fetchFirstOk([geoRevUrl], 4500) : null,
    fetchFirstOk(osmMirrorUrls, 9000),
    fetchFirstOk(photonUrls, 9000),
    fetchFirstOk(wikiMirrorUrls, 6000),
  ]);

  let streetContext = streetHint;
  if (!streetContext && geoRevHit?.json?.features?.[0]?.properties) {
    const rp = geoRevHit.json.features[0].properties;
    streetContext = [rp.street, rp.suburb, rp.city].filter(Boolean).join(", ") || rp.formatted || "";
  }

  const map = new Map<string, NearbyPlaceItem>();

  // Geoapify (optional enrichment layer)
  if (geoHit?.json?.features) {
    for (const f of geoHit.json.features) {
      const p = f.properties;
      const name = (p?.name || "").trim();
      if (!name || !isValidPlaceName(name) || p?.lat === undefined || p?.lon === undefined) continue;
      const key = name.toLowerCase();
      if (map.has(key)) continue;
      const cats = (p.categories ?? []).join(" ");
      const cat = classifyCategory(`${cats} ${name}`);
      const rawKind = p.categories?.[0]?.split(".").pop() || cat;
      const tags = { opening_hours: p.opening_hours };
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
        is247: isLikely247(name, tags),
      });
    }
  }

  // OpenStreetMap via multi-mirror Overpass (primary ground truth)
  if (osmHit?.json?.elements) {
    for (const el of osmHit.json.elements) {
      const name = el.tags?.name?.trim();
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!name || !isValidPlaceName(name) || elLat === undefined || elLng === undefined) continue;
      const key = name.toLowerCase();
      if (map.has(key)) continue;
      const rawKind = el.tags?.amenity || el.tags?.shop || "place";
      const cat = classifyCategory(`${rawKind} ${name}`);
      const tags = { opening_hours: el.tags?.opening_hours };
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
        source: "OpenStreetMap",
        is247: isLikely247(name, tags),
      });
    }
  }

  // Photon (OSM geocoder) — real POIs only
  if (photonHit?.json?.features) {
    for (const f of photonHit.json.features) {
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
      const tags = { opening_hours: p?.opening_hours };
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
        is247: isLikely247(name, tags),
      });
    }
  }

  // Wikipedia Geo (multi-domain) — landmarks & institutions
  if (wikiHit?.json?.query?.geosearch) {
    for (const w of wikiHit.json.query.geosearch) {
      const key = w.title.toLowerCase();
      if (map.has(key)) continue;
      const cat = classifyCategory(w.title);
      if (category !== "all" && cat !== category) continue;
      const tags = {};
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
        is247: isLikely247(w.title, tags),
      });
    }
  }

  // Filter for 24/7 essential services if requested
  let finalPlaces = Array.from(map.values())
    .sort((a, b) => a.distM - b.distM);
  
  if (only247) {
    finalPlaces = finalPlaces.filter(p => {
      // General 24/7 filter
      return isLikely247(p.name, p as any);
    });
  }
  
  if (emergencyOnly) {
    finalPlaces = finalPlaces.filter(p => 
      p.category === "hospital"  // hospital category includes pharmacy, clinic, health
    );
  }
  
  const places = finalPlaces.slice(0, 60);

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

  const payload = {
    count: places.length,
    streetContext,
    category,
    radiusM,
    only247: only247 || emergencyOnly,
    places,
    aiSummary,
    ...(searchParams.get("debug") === "1" ? { sourceUrls: { osm: osmMirrorUrls, wiki: wikiMirrorUrls } } : {}),
  };
  nearbyCache.set(cacheKey, { ts: Date.now(), payload });

  return NextResponse.json(
    payload,
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
