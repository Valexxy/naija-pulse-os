import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as cheerio from "cheerio";
import DOMPurify from "isomorphic-dompurify";
import {
  findUserByUsername,
  SESSION_COOKIE,
  upsertUser,
  verifySessionToken,
} from "@/lib/auth-store";
import { getCommunityBusinesses, saveCommunityBusiness } from "@/lib/intel-db";
import { checkApiRateLimit } from "@/lib/upstash-ratelimit";

export interface BusinessDirectoryEntry {
  id: string;
  name: string;
  type:
    | "hospital"
    | "pharmacy"
    | "police"
    | "fire"
    | "bank"
    | "market"
    | "fuel_station"
    | "hotel"
    | "restaurant"
    | "tech_digital"
    | "food_kitchen"
    | "fashion_thrift"
    | "logistics"
    | "freelance"
    | "other";
  category: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  openingHours: string;
  closingHours: string;
  state: string;
  lga: string;
  distanceKm?: number;
  emergencyBadge?: boolean;
  rating?: number;
  lastVerified: string;
  isShopFree?: boolean;
  ownerHandle?: string;
  whatsappOrLink?: string;
  serviceArea?: string;
  cacNumber?: string;
  legalBadge?: string;
  promoOffer?: string;
  priceFrom?: string;
  deliveryOption?: string;
  source?: "community" | "osm" | "nominatim" | "verified_seed";
}

const PROHIBITED_TERMS = /\b(scam|ponzi|yahoo|weapon|gun|cocaine|heroin|meth|counterfeit|fake\s*currency|stolen|fraud|money\s*doubling)\b/i;

const BusinessRegisterSchema = z.object({
  name: z.string().trim().min(2, "Business name must be at least 2 characters").max(80),
  type: z.enum([
    "tech_digital",
    "food_kitchen",
    "fashion_thrift",
    "logistics",
    "freelance",
    "hospital",
    "pharmacy",
    "bank",
    "market",
    "fuel_station",
    "hotel",
    "restaurant",
    "other",
  ]),
  category: z.string().trim().min(2).max(50),
  isShopFree: z.boolean().default(true),
  serviceArea: z.string().trim().min(2).max(90).optional(),
  address: z.string().trim().max(160).optional(),
  phone: z.string().trim().min(6, "Valid contact phone or WhatsApp required").max(32),
  whatsappOrLink: z.string().trim().max(160).optional(),
  openingHours: z.string().trim().min(2).max(60).default("8:00 AM"),
  closingHours: z.string().trim().max(60).default("7:00 PM"),
  promoOffer: z.string().trim().max(100).optional(),
  priceFrom: z.string().trim().max(40).optional(),
  deliveryOption: z.string().trim().max(50).optional(),
  state: z.string().trim().min(2).max(40),
  lga: z.string().trim().max(50).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  cacNumber: z.string().trim().max(30).optional(),
  legalAttested: z.literal(true, {
    message: "You must confirm legal & NDPA compliance to publish",
  }),
});

export interface BusinessDirectoryResponse {
  businesses: BusinessDirectoryEntry[];
  totalCount: number;
  searchedType: string;
  searchState: string;
  searchLga: string;
  lastUpdated: string;
}

// Comprehensive mock business directory data for Nigerian states
const MOCK_BUSINESS_DIRECTORY: BusinessDirectoryEntry[] = [
  // Lagos State - Hospitals & Emergency
  {
    id: "hosp-1",
    name: "General Hospital Lagos",
    type: "hospital",
    category: "General Hospital",
    address: "Idiagbon Street, Obalende, Lagos Island",
    lat: 6.4518,
    lng: 3.4152,
    phone: "+234-1-7743701",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Lagos",
    lga: "Eti-Osa",
    emergencyBadge: true,
    rating: 4.2,
    lastVerified: "2026-12-15T00:00:00Z",
  },
  {
    id: "hosp-2",
    name: "Lagos State University Teaching Hospital (LASUTH)",
    type: "hospital",
    category: "Teaching Hospital",
    address: "Ipaja Road, Ikeja, Lagos",
    lat: 6.5778,
    lng: 3.3255,
    phone: "+234-1-4763000",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Lagos",
    lga: "Ikeja",
    emergencyBadge: true,
    rating: 4.5,
    lastVerified: "2026-12-15T00:00:00Z",
  },
  {
    id: "pharm-1",
    name: "MediPharm Plus",
    type: "pharmacy",
    category: "Chemist",
    address: "12 Moloney Street, Sabo, Yaba, Lagos",
    lat: 6.5123,
    lng: 3.3921,
    phone: "+234-1-7745678",
    openingHours: "8:00 AM - 10:00 PM",
    closingHours: "10:00 PM",
    state: "Lagos",
    lga: "Yaba",
    emergencyBadge: false,
    rating: 4.0,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Anambra State - Hospitals & Markets
  {
    id: "hosp-3",
    name: "Amaku Hospital",
    type: "hospital",
    category: "Private Hospital",
    address: "Emmanuel Iwu Street, Amaku, Onitsha",
    lat: 6.1667,
    lng: 6.7833,
    phone: "+234-7035678901",
    openingHours: "6:00 AM - 10:00 PM",
    closingHours: "10:00 PM",
    state: "Anambra",
    lga: "Onitsha North",
    emergencyBadge: false,
    rating: 4.1,
    lastVerified: "2026-12-17T00:00:00Z",
  },
  {
    id: "market-1",
    name: "Relief Market Ogbaru",
    type: "market",
    category: "Foodstuff Market",
    address: "Ogbaru LGA, Anambra State",
    lat: 6.2345,
    lng: 6.9123,
    phone: "+234-8031234567",
    openingHours: "5:00 AM - 8:00 PM",
    closingHours: "8:00 PM",
    state: "Anambra",
    lga: "Ogbaru",
    emergencyBadge: false,
    rating: 4.3,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Kano State - Fuel Stations & Banks
  {
    id: "fuel-3",
    name: "Mobil Filling Station",
    type: "fuel_station",
    category: "Fuel Station",
    address: "Kano - Kaduna Road, Kano",
    lat: 12.0022,
    lng: 8.5920,
    phone: "+234-7080987654",
    openingHours: "5:00 AM - 10:00 PM",
    closingHours: "10:00 PM",
    state: "Kano",
    lga: "Kano Municipal",
    emergencyBadge: false,
    rating: 3.8,
    lastVerified: "2026-12-18T00:00:00Z",
  },
  {
    id: "bank-1",
    name: "Access Bank",
    type: "bank",
    category: "Commercial Bank",
    address: "BESON Plaza, Kano City",
    lat: 12.0045,
    lng: 8.5234,
    phone: "+234-7030123456",
    openingHours: "8:00 AM - 4:00 PM",
    closingHours: "4:00 PM",
    state: "Kano",
    lga: "Kano Municipal",
    emergencyBadge: false,
    rating: 4.2,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Oyo State - Hospitals & Schools
  {
    id: "hosp-4",
    name: "Oyo State Hospital",
    type: "hospital",
    category: "Government Hospital",
    address: "Agodi Gate, Ibadan, Oyo State",
    lat: 7.3574,
    lng: 3.9333,
    phone: "+234-24003000",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Oyo",
    lga: "Ibadan North",
    emergencyBadge: true,
    rating: 3.9,
    lastVerified: "2026-12-16T00:00:00Z",
  },
  {
    id: "school-1",
    name: "St. Louis Grammar School",
    type: "other",
    category: "Secondary School",
    address: "1 Adeniran Ogunsanya Street, Ibadan",
    lat: 7.3894,
    lng: 3.9200,
    phone: "+234-24001234",
    openingHours: "7:30 AM - 4:00 PM",
    closingHours: "4:00 PM",
    state: "Oyo",
    lga: "Ibadan North",
    emergencyBadge: false,
    rating: 4.5,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Abuja (FCT) - Emergency Services
  {
    id: "hosp-5",
    name: "National Hospital Abuja",
    type: "hospital",
    category: "Federal Hospital",
    address: "State Hospital Road, Abuja",
    lat: 9.0698,
    lng: 7.4774,
    phone: "+234-9-2345678",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "FCT",
    lga: "Abuja Municipal",
    emergencyBadge: true,
    rating: 4.3,
    lastVerified: "2026-12-18T00:00:00Z",
  },
  {
    id: "police-1",
    name: "State CID Abuja",
    type: "police",
    category: "Police Command",
    address: "Independence Avenue, Abuja",
    lat: 9.0765,
    lng: 7.3986,
    phone: "+234-9-2340000",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "FCT",
    lga: "Abuja Municipal",
    emergencyBadge: true,
    rating: 3.5,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Cross River State - Hotels & Restaurants
  {
    id: "hotel-1",
    name: "Canaan Hotel",
    type: "hotel",
    category: "Hotel",
    address: "Murtala Mohammed Highway, Calabar",
    lat: 4.9523,
    lng: 8.3211,
    phone: "+234-8034567890",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Cross River",
    lga: "Calabar Municipal",
    emergencyBadge: false,
    rating: 4.4,
    lastVerified: "2026-12-18T00:00:00Z",
  },
  {
    id: "restaurant-1",
    name: "Blue Restaurant",
    type: "restaurant",
    category: "Seafood Restaurant",
    address: "Ekpo Abasio Road, Calabar",
    lat: 4.9456,
    lng: 8.3123,
    phone: "+234-8123456789",
    openingHours: "12:00 PM - 11:00 PM",
    closingHours: "11:00 PM",
    state: "Cross River",
    lga: "Calabar Municipal",
    emergencyBadge: false,
    rating: 4.6,
    lastVerified: "2026-12-18T00:00:00Z",
  },

  // Rivers State - Police & Fire
  {
    id: "fire-1",
    name: "Rivers Fire Service",
    type: "fire",
    category: "Fire Service",
    address: "Port Harcourt, Rivers State",
    lat: 4.8156,
    lng: 7.0498,
    phone: "+234-8033106635",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Rivers",
    lga: "Port Harcourt",
    emergencyBadge: true,
    rating: 4.0,
    lastVerified: "2026-12-17T00:00:00Z",
  },
  {
    id: "police-2",
    name: "Rivers State Police Command",
    type: "police",
    category: "State Police Command",
    address: "Abuloma, Port Harcourt",
    lat: 4.8234,
    lng: 7.0567,
    phone: "+234-8032003514",
    openingHours: "24 hours",
    closingHours: "24 hours",
    state: "Rivers",
    lga: "Port Harcourt",
    emergencyBadge: true,
    rating: 3.7,
    lastVerified: "2026-12-17T00:00:00Z",
  },
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "";
  const state = (searchParams.get("state") || "").replace(/\s+state$/i, "").trim();
  const lga = searchParams.get("lga") || "";
  const query = searchParams.get("query") || searchParams.get("q") || "";
  const scope = (searchParams.get("scope") || "local").toLowerCase(); // local | worldwide
  const lat = parseFloat(searchParams.get("lat") || "");
  const lng = parseFloat(searchParams.get("lng") || "");
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);

  // 0. Community-submitted businesses (worldwide + local Gen-Z shop-free hustles)
  const communityEntries = (getCommunityBusinesses() as unknown as BusinessDirectoryEntry[]).map((b) => ({
    ...b,
    source: "community" as const,
  }));

  // 1. Google Places Nearby (when GOOGLE_PLACES_API_KEY is set) + Tight 6km Overpass + Photon Geo-Biased Search
  let liveBusinesses: BusinessDirectoryEntry[] = [];
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const distKm = (aLat: number, aLng: number, bLat: number, bLng: number) => {
    const dLat = toRad(bLat - aLat);
    const dLng = toRad(bLng - aLng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  if (hasCoords && scope !== "worldwide") {
    const geoapifyKey = process.env.GEOAPIFY_API_KEY || process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (geoapifyKey) {
      try {
        const gaRes = await fetch(
          `https://api.geoapify.com/v2/places?categories=commercial,catering,healthcare,service.financial,accommodation,service.vehicle.fuel,education,entertainment&filter=circle:${lng},${lat},15000&bias=proximity:${lng},${lat}&limit=80&apiKey=${encodeURIComponent(geoapifyKey)}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (gaRes.ok) {
          const gaj = (await gaRes.json()) as {
            features?: Array<{
              properties?: {
                place_id?: string;
                name?: string;
                formatted?: string;
                address_line1?: string;
                address_line2?: string;
                lat?: number;
                lon?: number;
                distance?: number;
                categories?: string[];
                datasource?: { raw?: { phone?: string; opening_hours?: string } };
              };
            }>;
          };
          for (const feat of gaj.features ?? []) {
            const p = feat.properties;
            if (!p?.name || p.lat == null || p.lon == null) continue;
            const cats = p.categories ?? [];
            const catStr = cats.join(" ");
            const mappedType: BusinessDirectoryEntry["type"] = catStr.includes("hospital")
              ? "hospital"
              : catStr.includes("pharmacy")
                ? "pharmacy"
                : catStr.includes("financial") || catStr.includes("bank")
                  ? "bank"
                  : catStr.includes("fuel")
                    ? "fuel_station"
                    : catStr.includes("accommodation") || catStr.includes("hotel")
                      ? "hotel"
                      : catStr.includes("catering") || catStr.includes("restaurant")
                        ? "restaurant"
                        : "other";
            liveBusinesses.push({
              id: `geoapify-${p.place_id || Math.random().toString(36).slice(2, 9)}`,
              name: p.name,
              type: mappedType,
              category: (cats[cats.length - 1] || "business").split(".").pop()?.replace(/_/g, " ") || "business",
              address: p.formatted || [p.address_line1, p.address_line2].filter(Boolean).join(", ") || `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`,
              lat: p.lat,
              lng: p.lon,
              phone: p.datasource?.raw?.phone || "Directory",
              openingHours: p.datasource?.raw?.opening_hours || "8:00 AM - 6:00 PM",
              closingHours: "",
              state: state || "Nigeria",
              lga: lga || "",
              distanceKm: p.distance != null ? p.distance / 1000 : distKm(lat, lng, p.lat, p.lon),
              emergencyBadge: mappedType === "hospital",
              legalBadge: "✓ Geoapify Live",
              source: "verified_seed",
              lastVerified: new Date().toISOString(),
            });
          }
        }
      } catch {}
    }

    const googleKey = process.env.GOOGLE_PLACES_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      try {
        const gRes = await fetch(
          `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=5000&key=${googleKey}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (gRes.ok) {
          const gj = (await gRes.json()) as {
            results?: Array<{
              place_id: string;
              name: string;
              vicinity?: string;
              rating?: number;
              types?: string[];
              opening_hours?: { open_now?: boolean };
              geometry?: { location?: { lat: number; lng: number } };
            }>;
          };
          for (const gp of gj.results ?? []) {
            const gLat = gp.geometry?.location?.lat;
            const gLng = gp.geometry?.location?.lng;
            if (!gp.name || gLat == null || gLng == null) continue;
            const tList = gp.types ?? [];
            const mappedType: BusinessDirectoryEntry["type"] = tList.includes("hospital")
              ? "hospital"
              : tList.includes("pharmacy")
                ? "pharmacy"
                : tList.includes("bank") || tList.includes("atm")
                  ? "bank"
                  : tList.includes("gas_station")
                    ? "fuel_station"
                    : tList.includes("lodging")
                      ? "hotel"
                      : tList.includes("restaurant") || tList.includes("food")
                        ? "restaurant"
                        : "other";
            liveBusinesses.push({
              id: `gplace-${gp.place_id}`,
              name: gp.name,
              type: mappedType,
              category: (tList[0] || "business").replace(/_/g, " "),
              address: gp.vicinity || `${gLat.toFixed(4)}, ${gLng.toFixed(4)}`,
              lat: gLat,
              lng: gLng,
              phone: "Google Directory",
              openingHours: gp.opening_hours?.open_now ? "Open Now" : "Check Google Maps",
              closingHours: "",
              state: state || "Nigeria",
              lga: lga || "",
              distanceKm: distKm(lat, lng, gLat, gLng),
              rating: gp.rating,
              emergencyBadge: mappedType === "hospital",
              legalBadge: "✓ Google Live",
              source: "verified_seed",
              lastVerified: new Date().toISOString(),
            });
          }
        }
      } catch {}
    }

    // 12km Overpass query so businesses along adjacent corridors (e.g. Owerri Rd / Onitsha from Atani) are captured
    const overpassQuery = `[out:json][timeout:9];(nwr["shop"](around:12000,${lat},${lng});nwr["office"](around:12000,${lat},${lng});nwr["craft"](around:12000,${lat},${lng});nwr["industrial"]["name"](around:12000,${lat},${lng});nwr["club"]["name"](around:12000,${lat},${lng});nwr["amenity"~"hospital|clinic|pharmacy|police|fire_station|bank|atm|fuel|marketplace|restaurant|cafe|fast_food|school|university|post_office|community_centre"](around:12000,${lat},${lng});nwr["tourism"~"hotel|guest_house"](around:12000,${lat},${lng}););out center 250;`;
    for (const host of [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://lz4.overpass-api.de/api/interpreter",
    ]) {
      try {
        const osmRes = await fetch(host, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal: AbortSignal.timeout(7500),
        });
        if (osmRes.ok) {
          const osmData = (await osmRes.json()) as {
            elements?: Array<{
              id: number;
              lat?: number;
              lon?: number;
              center?: { lat: number; lon: number };
              tags?: Record<string, string>;
            }>;
          };
          const seenOsm = new Set(liveBusinesses.map((b) => b.name.toLowerCase()));
          const osmMapped = (osmData.elements ?? [])
            .filter((el) => el.tags?.name && (el.lat != null || el.center?.lat != null))
            .map((el) => {
              const tags = el.tags ?? {};
              const elLat = el.lat ?? el.center?.lat ?? lat;
              const elLng = el.lon ?? el.center?.lon ?? lng;
              const rawCat = tags.shop || tags.craft || tags.office || tags.amenity || tags.tourism || "business";
              const mappedType: BusinessDirectoryEntry["type"] =
                rawCat === "fire_station"
                  ? "fire"
                  : rawCat === "fuel"
                    ? "fuel_station"
                    : rawCat === "marketplace"
                      ? "market"
                      : rawCat === "clinic"
                        ? "hospital"
                        : rawCat === "fast_food" || rawCat === "cafe"
                          ? "restaurant"
                          : rawCat === "guest_house"
                            ? "hotel"
                            : (["hospital", "pharmacy", "police", "bank", "hotel", "restaurant"].includes(rawCat)
                                ? (rawCat as BusinessDirectoryEntry["type"])
                                : "other");
              const distanceKm = distKm(lat, lng, elLat, elLng);
              const fullAddr = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:city"]]
                .filter(Boolean)
                .join(", ");
              return {
                id: `osm-${el.id}`,
                name: tags.name!,
                type: mappedType,
                category: rawCat.replace(/_/g, " "),
                address: fullAddr || `${tags["addr:city"] || state || "Area"} (${elLat.toFixed(4)}, ${elLng.toFixed(4)})`,
                lat: elLat,
                lng: elLng,
                phone: tags.phone || tags["contact:phone"] || tags["contact:mobile"] || "Call Directory",
                openingHours: tags.opening_hours || "8:00 AM - 6:00 PM",
                closingHours: "",
                state: tags["addr:state"] || state || "Nigeria",
                lga: tags["addr:city"] || tags["addr:suburb"] || "",
                distanceKm,
                emergencyBadge: ["hospital", "police", "fire"].includes(mappedType),
                legalBadge: "✓ OSM Live",
                source: "osm" as const,
                lastVerified: new Date().toISOString(),
              };
            })
            .filter((b) => {
              const k = b.name.toLowerCase();
              if (seenOsm.has(k)) return false;
              seenOsm.add(k);
              return true;
            });
          liveBusinesses = [...liveBusinesses, ...osmMapped];
          if (osmMapped.length > 0) break;
        }
      } catch {}
    }

    // 1b. Coordinate-biased Photon (OpenStreetMap) discovery across 16+ niches
    {
      try {
        const photonQueries = query
          ? [query, `${query} ${state || ""}`.trim()]
          : [
              "bank",
              "pharmacy",
              "supermarket",
              "restaurant",
              "eatery",
              "hotel",
              "hospital",
              "fuel",
              "market",
              "foods",
              "club",
              "factory",
              "salon",
              "fashion",
              "electronics",
              "logistics",
            ];
        const bbox = `&bbox=${(lng - 0.16).toFixed(4)},${(lat - 0.16).toFixed(4)},${(lng + 0.16).toFixed(4)},${(lat + 0.16).toFixed(4)}`;
        const pResults = await Promise.allSettled(
          photonQueries.map((pq) =>
            fetch(
              `https://photon.komoot.io/api/?q=${encodeURIComponent(pq)}&lat=${lat}&lon=${lng}${bbox}&limit=6`,
              { signal: AbortSignal.timeout(3500) }
            ).then((r) => (r.ok ? r.json() : null))
          )
        );
        const seenP = new Set(liveBusinesses.map((b) => b.name.toLowerCase()));
        for (const pr of pResults) {
          if (pr.status !== "fulfilled" || !pr.value?.features) continue;
          for (const feat of pr.value.features as Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: { osm_id?: number; name?: string; osm_value?: string; street?: string; city?: string; state?: string };
          }>) {
            const pName = feat.properties?.name?.trim();
            const coords = feat.geometry?.coordinates;
            if (!pName || !coords || seenP.has(pName.toLowerCase())) continue;
            const bLng = coords[0];
            const bLat = coords[1];
            if (bLat < 4.0 || bLat > 14.0 || bLng < 2.5 || bLng > 15.0) continue;
            const dKm = distKm(lat, lng, bLat, bLng);
            if (dKm > (query ? 30 : 15)) continue;
            seenP.add(pName.toLowerCase());
            const val = feat.properties?.osm_value || "business";
            const mappedType: BusinessDirectoryEntry["type"] =
              val === "pharmacy"
                ? "pharmacy"
                : val === "bank"
                  ? "bank"
                  : val === "hotel"
                    ? "hotel"
                    : val === "hospital" || val === "clinic"
                      ? "hospital"
                      : val === "fuel"
                        ? "fuel_station"
                        : val === "restaurant" || val === "fast_food"
                          ? "restaurant"
                          : "other";
            liveBusinesses.push({
              id: `photon-${feat.properties?.osm_id ?? Math.random().toString(36).slice(2, 8)}`,
              name: pName,
              type: mappedType,
              category: val.replace(/_/g, " "),
              address: [feat.properties?.street, feat.properties?.city, feat.properties?.state].filter(Boolean).join(", ") || `${bLat.toFixed(4)}, ${bLng.toFixed(4)}`,
              lat: bLat,
              lng: bLng,
              phone: "Directory",
              openingHours: "8:00 AM - 6:00 PM",
              closingHours: "",
              state: feat.properties?.state?.replace(/\s+state$/i, "") || state || "Nigeria",
              lga: feat.properties?.city || "",
              distanceKm: dKm,
              emergencyBadge: mappedType === "hospital",
              legalBadge: "✓ Nearby Live",
              source: "nominatim",
              lastVerified: new Date().toISOString(),
            });
          }
        }
      } catch {}
    }
    // 1c. Live Nigerian Web Directory Extraction (BusinessList.com.ng & Finelib.com via Cheerio)
    try {
      const targetSlug = (lga || state || "lagos")
        .toLowerCase()
        .replace(/\s+state$/i, "")
        .trim()
        .replace(/[^a-z0-9]+/g, "-");
      const dirUrls = [
        `https://www.businesslist.com.ng/location/${targetSlug}`,
        `https://www.finelib.com/cities/${targetSlug}`,
      ];
      const dirHtmls = await Promise.allSettled(
        dirUrls.map((u) =>
          fetch(u, {
            signal: AbortSignal.timeout(4000),
            headers: { "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/1.0)" },
          }).then((r) => (r.ok ? r.text() : ""))
        )
      );
      const seenDir = new Set(liveBusinesses.map((b) => b.name.toLowerCase()));
      for (const dr of dirHtmls) {
        if (dr.status !== "fulfilled" || !dr.value) continue;
        const $ = cheerio.load(dr.value);
        $(".company, .box_content, .cmp_list li, .listing-item").each((_, el) => {
          const name = $(el).find("h4 a, h3 a, .cmp_name a, a strong").first().text().trim();
          const addr = $(el).find(".address, .cmp_addr, p").first().text().trim();
          const tel = $(el).find("a[href^='tel:'], .phone").first().text().trim();
          if (!name || name.length < 3 || seenDir.has(name.toLowerCase())) return;
          seenDir.add(name.toLowerCase());
          const href = $(el).find("a").first().attr("href");
          liveBusinesses.push({
            id: `ngdir-${name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
            name,
            type: /hospital|clinic|medical/i.test(name)
              ? "hospital"
              : /pharmacy/i.test(name)
                ? "pharmacy"
                : /hotel|suites|resort/i.test(name)
                  ? "hotel"
                  : /food|eatery|restaurant|kitchen|cater/i.test(name)
                    ? "restaurant"
                    : /bank/i.test(name)
                      ? "bank"
                      : "other",
            category: "Nigerian Web Directory",
            address: addr || `${lga || state}, Nigeria`,
            lat,
            lng,
            phone: tel || "Directory",
            openingHours: "8:00 AM",
            closingHours: "6:00 PM",
            state: state || "Nigeria",
            lga: lga || state || "Nigeria",
            whatsappOrLink: href && href.startsWith("http") ? href : undefined,
            lastVerified: "Directory Live",
            legalBadge: "✓ NG Web Directory",
            source: "osm",
          });
        });
      }
    } catch {}
  }

  // 1d. If Overpass returned < 6 businesses, query Nominatim OpenStreetMap for real shops, banks, pharmacies & hotels
  if (liveBusinesses.length < 6) {
    try {
      const searchTarget = state || (hasCoords ? `${lat.toFixed(2)},${lng.toFixed(2)}` : "Anambra");
      const nomQueries = ["shop", "bank", "pharmacy", "hotel"];
      const nomResults = await Promise.allSettled(
        nomQueries.map((nq) =>
          fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${nq} ${searchTarget} Nigeria`)}&format=json&addressdetails=1&extratags=1&limit=8`,
            {
              headers: { "User-Agent": "NaijaPulseOS/3.0" },
              signal: AbortSignal.timeout(4000),
            }
          ).then((r) => (r.ok ? r.json() : []))
        )
      );
      const seenNom = new Set(liveBusinesses.map((b) => b.name.toLowerCase()));
      for (const nr of nomResults) {
        if (nr.status !== "fulfilled" || !Array.isArray(nr.value)) continue;
        for (const item of nr.value as Array<{
          place_id: number;
          lat: string;
          lon: string;
          display_name?: string;
          name?: string;
          type?: string;
          address?: Record<string, string>;
          extratags?: Record<string, string>;
        }>) {
          const bName = (item.name || item.display_name?.split(",")[0] || "").trim();
          if (!bName || seenNom.has(bName.toLowerCase())) continue;
          seenNom.add(bName.toLowerCase());
          const bLat = parseFloat(item.lat);
          const bLng = parseFloat(item.lon);
          const mappedType: BusinessDirectoryEntry["type"] =
            item.type === "pharmacy"
              ? "pharmacy"
              : item.type === "bank"
                ? "bank"
                : item.type === "hotel"
                  ? "hotel"
                  : item.type === "hospital"
                    ? "hospital"
                    : "other";
          liveBusinesses.push({
            id: `nom-${item.place_id}`,
            name: bName,
            type: mappedType,
            category: (item.type || "business").replace(/_/g, " "),
            address: item.display_name || `${bLat.toFixed(4)}, ${bLng.toFixed(4)}`,
            lat: bLat,
            lng: bLng,
            phone: item.extratags?.phone || item.extratags?.["contact:phone"] || "Call Directory",
            openingHours: item.extratags?.opening_hours || "8:00 AM - 6:00 PM",
            closingHours: "",
            state: item.address?.state?.replace(/\s+state$/i, "") || state || "Nigeria",
            lga: item.address?.city || item.address?.town || item.address?.county || "",
            emergencyBadge: mappedType === "hospital",
            lastVerified: new Date().toISOString(),
          });
        }
      }
    } catch {}
  }

  // 1e. Live DuckDuckGo HTML Nigerian business lookup when a specific query is typed (discovers unmapped OSM eateries/shops like 5 Star Eatery)
  if (query && query.trim().length >= 2) {
    try {
      const ddgQ = `"${query.trim()}" ${lga || state || "Nigeria"} address phone`;
      const ddgRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(ddgQ)}`, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
        signal: AbortSignal.timeout(3500),
      });
      if (ddgRes.ok) {
        const html = await ddgRes.text();
        const $ = cheerio.load(html);
        const seenWeb = new Set(liveBusinesses.map((b) => b.name.toLowerCase()));
        $(".result").slice(0, 6).each((idx, el) => {
          const titleRaw = $(el).find(".result__a").text().trim();
          const snippet = $(el).find(".result__snippet").text().trim();
          const href = $(el).find(".result__a").attr("href") || "";
          const cleanName = titleRaw.split(/\s+[-|–:]\s+/)[0]?.trim() || titleRaw;
          if (!cleanName || cleanName.length < 3 || seenWeb.has(cleanName.toLowerCase())) return;
          seenWeb.add(cleanName.toLowerCase());
          const phoneMatch = snippet.match(/(\+?234[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{4}|0[789][01]\d[\s-]?\d{3}[\s-]?\d{4})/);
          const lowerAll = `${cleanName} ${snippet}`.toLowerCase();
          const inferredType: BusinessDirectoryEntry["type"] =
            /eatery|restaurant|food|kitchen|cater|grill|suya|buka/i.test(lowerAll)
              ? "restaurant"
              : /hospital|clinic|medical|health/i.test(lowerAll)
                ? "hospital"
                : /pharmacy|chemist|drug/i.test(lowerAll)
                  ? "pharmacy"
                  : /hotel|lodge|suites/i.test(lowerAll)
                    ? "hotel"
                    : /bank|atm/i.test(lowerAll)
                      ? "bank"
                      : "other";
          liveBusinesses.push({
            id: `ddg-${idx}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
            name: cleanName,
            type: inferredType,
            category: "Live Web Discovery",
            address: snippet.slice(0, 140) || `${lga || state || "Nigeria"}`,
            lat: hasCoords ? lat : 6.5244,
            lng: hasCoords ? lng : 3.3792,
            phone: phoneMatch ? phoneMatch[1] : "Web Listing",
            openingHours: "8:00 AM",
            closingHours: "8:00 PM",
            state: state || "Nigeria",
            lga: lga || state || "Nigeria",
            whatsappOrLink: href.startsWith("http") ? href : undefined,
            lastVerified: "Live Web",
            legalBadge: "✓ Live Web Discovery",
            source: "osm",
          });
        });
      }
    } catch {}
  }

  // Filter & merge community-registered businesses (worldwide) + live OSM + fallback
  const cleanFilterState = scope === "worldwide" ? "" : (state || "").replace(/\s+state$/i, "").trim().toLowerCase();
  const basePool =
    scope === "worldwide"
      ? [...communityEntries, ...MOCK_BUSINESS_DIRECTORY]
      : [...communityEntries, ...(liveBusinesses.length > 0 ? liveBusinesses : MOCK_BUSINESS_DIRECTORY)];

  let filtered = basePool.map((b) => {
    if (!hasCoords || b.distanceKm !== undefined) return b;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b.lat - lat);
    const dLng = toRad(b.lng - lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return { ...b, distanceKm };
  });

  if (cleanFilterState && liveBusinesses.length === 0) {
    const stateMatches = filtered.filter((b) =>
      b.source === "community" ||
      b.state.replace(/\s+state$/i, "").trim().toLowerCase().includes(cleanFilterState) ||
      (cleanFilterState === "abuja" && /fct|abuja/i.test(b.state))
    );
    if (stateMatches.length > 0) {
      filtered = stateMatches;
    } else if (hasCoords) {
      filtered = filtered.slice(0, 8).map((b) => ({ ...b, state }));
    }
  } else if (cleanFilterState && liveBusinesses.length > 0) {
    const stateMatched = filtered.filter((b) => {
      if (b.source === "community") return true;
      const bs = b.state.replace(/\s+state$/i, "").trim().toLowerCase();
      return !bs || bs === "nigeria" || bs.includes(cleanFilterState);
    });
    if (stateMatched.length > 0) filtered = stateMatched;
  }

  if (lga) {
    filtered = filtered.filter((b) => b.lga.toLowerCase().includes(lga.toLowerCase()));
  }

  if (type && type !== "all") {
    filtered = filtered.filter((b) => b.type === type);
  }

  if (query) {
    const qLower = query.toLowerCase();
    const SYNONYMS: Record<string, string[]> = {
      restaurant: ["restaurant", "eatery", "cater", "kitchen", "food", "grill", "buka", "suya", "fast_food", "food_kitchen", "dining", "cafe"],
      supermarket: ["supermarket", "mall", "provision", "store", "mart", "grocery", "market", "shop"],
      bank: ["bank", "atm", "microfinance", "fintech"],
      pharmacy: ["pharmacy", "chemist", "drug", "med"],
      fuel: ["fuel", "petrol", "gas", "filling", "diesel", "nnpc"],
      hotel: ["hotel", "lodge", "suites", "guest", "resort", "inn"],
      hospital: ["hospital", "clinic", "medical", "health", "maternity"],
    };
    const terms = SYNONYMS[qLower] ?? [qLower];
    filtered = filtered.filter((b) => {
      const hay = `${b.name} ${b.type} ${b.category} ${b.address} ${b.phone}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    });
  }

  // Sort by nearest distance when coordinates are provided, otherwise emergency + rating
  filtered.sort((a, b) => {
    if (hasCoords && a.distanceKm !== undefined && b.distanceKm !== undefined) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.emergencyBadge && !b.emergencyBadge) return -1;
    if (!a.emergencyBadge && b.emergencyBadge) return 1;
    if ((b.rating ?? 0) > (a.rating ?? 0)) return -1;
    if ((a.rating ?? 0) > (b.rating ?? 0)) return 1;
    return 0;
  });

  // Apply max distance filter (mock - in production would calculate actual distance)
  // For now, just return all filtered results within reasonable range

  const response: BusinessDirectoryResponse = {
    businesses: filtered,
    totalCount: filtered.length,
    searchedType: type || "all",
    searchState: state || "all",
    searchLga: lga || "all",
    lastUpdated: new Date().toISOString(),
  };

  return NextResponse.json(response, {
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=60",
    },
  });
}

// POST endpoint for logged-in users to register their business or shop-free Gen-Z hustle
export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (!token) {
      return NextResponse.json(
        { success: false, requiresAuth: true, error: "Sign in required to list your business." },
        { status: 401 }
      );
    }
    const session = await verifySessionToken(token);
    if (!session) {
      return NextResponse.json(
        { success: false, requiresAuth: true, error: "Session expired. Please sign in again." },
        { status: 401 }
      );
    }

    const rl = await checkApiRateLimit(`biz-reg:${session.username}`, 5, 300_000);
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: "Too many registrations. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const raw = await req.json();
    const parsed = BusinessRegisterSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid business details" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const clean = (v?: string) => (v ? DOMPurify.sanitize(v, { ALLOWED_TAGS: [] }).trim() : "");
    const cleanName = clean(data.name);
    const cleanCategory = clean(data.category);
    const cleanServiceArea = clean(data.serviceArea);
    const cleanAddress = clean(data.address);
    const textCheck = `${cleanName} ${cleanCategory} ${cleanServiceArea} ${cleanAddress}`;
    if (PROHIBITED_TERMS.test(textCheck)) {
      return NextResponse.json(
        { success: false, error: "Listing rejected by safety & legal compliance filter." },
        { status: 422 }
      );
    }

    // NDPA 2023 Privacy Protection: shop-free/home-based listings never expose personal street addresses
    const publicAddress = data.isShopFree
      ? `Shop-Free / Online · Serves ${data.serviceArea || data.lga || data.state} (NDPA Privacy Protected)`
      : (data.address || data.serviceArea || `${data.lga || data.state}`);

    const cacClean = data.cacNumber?.trim();
    const legalBadge = cacClean ? `🏅 CAC ${cacClean}` : "⚖️ NDPA Safe · Community";

    const newEntry: BusinessDirectoryEntry = {
      id: `bd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: data.type,
      category: cleanCategory,
      address: publicAddress,
      lat: data.lat ?? 6.1489,
      lng: data.lng ?? 6.7874,
      phone: clean(data.phone),
      openingHours: clean(data.openingHours),
      closingHours: clean(data.closingHours) || "7:00 PM",
      state: data.state.replace(/\s+state$/i, "").trim(),
      lga: data.lga || data.serviceArea || "",
      emergencyBadge: /(hospital|police|fire)/i.test(data.type),
      rating: 5.0,
      isShopFree: data.isShopFree,
      ownerHandle: `@${session.username}`,
      whatsappOrLink: data.whatsappOrLink || undefined,
      serviceArea: data.serviceArea || data.lga || data.state,
      cacNumber: cacClean || undefined,
      legalBadge,
      promoOffer: data.promoOffer || undefined,
      priceFrom: data.priceFrom || undefined,
      deliveryOption: data.deliveryOption || "Pickup + Delivery",
      source: "community",
      lastVerified: new Date().toISOString(),
    };

    saveCommunityBusiness(newEntry as unknown as Record<string, unknown>);

    // Reward logged-in founder with +30 XP (once per business id)
    const user = findUserByUsername(session.username);
    let updatedXp: number | undefined;
    if (user) {
      user.xp += 30;
      user.missionsDone = [...user.missionsDone.slice(-150), `biz:${newEntry.id}`];
      user.updatedAt = Date.now();
      upsertUser(user);
      updatedXp = user.xp;
    }

    return NextResponse.json(
      {
        success: true,
        message: "Business listed worldwide & +30 XP awarded!",
        entry: newEntry,
        xp: updatedXp,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 }
    );
  }
}