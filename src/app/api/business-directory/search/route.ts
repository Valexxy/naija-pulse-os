import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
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
  const query = searchParams.get("query") || "";
  const scope = (searchParams.get("scope") || "local").toLowerCase(); // local | worldwide
  const lat = parseFloat(searchParams.get("lat") || "");
  const lng = parseFloat(searchParams.get("lng") || "");
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);

  // 0. Community-submitted businesses (worldwide + local Gen-Z shop-free hustles)
  const communityEntries = (getCommunityBusinesses() as unknown as BusinessDirectoryEntry[]).map((b) => ({
    ...b,
    source: "community" as const,
  }));

  // 1. Real-time OpenStreetMap Overpass API (all shops, offices, crafts, amenities & tourism within 25km)
  let liveBusinesses: BusinessDirectoryEntry[] = [];
  if (hasCoords && scope !== "worldwide") {
    const overpassQuery = `[out:json][timeout:9];(nwr["shop"](around:25000,${lat},${lng});nwr["office"](around:25000,${lat},${lng});nwr["craft"](around:25000,${lat},${lng});nwr["amenity"~"hospital|clinic|pharmacy|police|fire_station|bank|atm|fuel|marketplace|restaurant|cafe|fast_food|school|university|post_office"](around:25000,${lat},${lng});nwr["tourism"~"hotel|guest_house"](around:25000,${lat},${lng}););out center 200;`;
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
          const toRad = (deg: number) => (deg * Math.PI) / 180;
          liveBusinesses = (osmData.elements ?? [])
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
              const dLat = toRad(elLat - lat);
              const dLng = toRad(elLng - lng);
              const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(toRad(lat)) * Math.cos(toRad(elLat)) * Math.sin(dLng / 2) ** 2;
              const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
            });
          if (liveBusinesses.length > 0) break;
        }
      } catch {}
    }
  }

  // 1b. If Overpass returned < 6 businesses, query Nominatim OpenStreetMap for real shops, banks, pharmacies & hotels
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
    filtered = filtered.filter(
      (b) =>
        b.name.toLowerCase().includes(qLower) ||
        b.address.toLowerCase().includes(qLower) ||
        b.phone.includes(query) ||
        b.category.toLowerCase().includes(qLower)
    );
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