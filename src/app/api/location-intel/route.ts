import { XMLParser } from "fast-xml-parser";
import { NextRequest, NextResponse } from "next/server";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { validatePremiumBatch } from "@/lib/validation-engine";
import { evaluateBusinessOpenStatus, getNigeriaDayStatus } from "@/lib/nigeria-validation";
import { buildPostHarvestAdvisory, lookupStateLocalDirectory } from "@/lib/nigeria-local-directory";

const NIGERIA_AIRPORTS = [
  { code: "LOS", name: "Murtala Muhammed Int'l (Lagos)", lat: 6.5774, lng: 3.3212 },
  { code: "ABV", name: "Nnamdi Azikiwe Int'l (Abuja)", lat: 9.0068, lng: 7.2632 },
  { code: "KAN", name: "Mallam Aminu Kano Int'l", lat: 12.0476, lng: 8.5246 },
  { code: "PHC", name: "Port Harcourt Int'l", lat: 5.0155, lng: 6.9496 },
  { code: "ENU", name: "Akanu Ibiam Int'l (Enugu)", lat: 6.4743, lng: 7.5619 },
  { code: "QOW", name: "Sam Mbakwe Airport (Owerri)", lat: 5.4271, lng: 7.206 },
  { code: "ABB", name: "Asaba Int'l Airport", lat: 6.2033, lng: 6.6589 },
  { code: "BNI", name: "Benin Airport", lat: 6.3169, lng: 5.5995 },
  { code: "KAD", name: "Kaduna Int'l Airport", lat: 10.696, lng: 7.3201 },
  { code: "YOL", name: "Yola Airport", lat: 9.2575, lng: 12.4304 },
  { code: "MIU", name: "Maiduguri Int'l Airport", lat: 11.8553, lng: 13.0809 },
  { code: "CBQ", name: "Margaret Ekpo Int'l (Calabar)", lat: 4.976, lng: 8.3472 },
  { code: "SKO", name: "Sadiq Abubakar III Int'l (Sokoto)", lat: 12.9163, lng: 5.2072 },
  { code: "JOS", name: "Yakubu Gowon Airport (Jos)", lat: 9.6398, lng: 8.869 },
  { code: "ILR", name: "Ilorin Int'l Airport", lat: 8.4402, lng: 4.4939 },
  { code: "AKR", name: "Akure Airport", lat: 7.2467, lng: 5.301 },
];

function findNearestAirport(lat: number, lng: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  let best = NIGERIA_AIRPORTS[0];
  let bestKm = Infinity;
  for (const ap of NIGERIA_AIRPORTS) {
    const dLat = toRad(ap.lat - lat);
    const dLng = toRad(ap.lng - lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(ap.lat)) * Math.sin(dLng / 2) ** 2;
    const km = 2 * 6371 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (km < bestKm) {
      bestKm = km;
      best = ap;
    }
  }
  return { ...best, distKm: Math.round(bestKm * 10) / 10 };
}

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

function stripHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatTimeInfo(pubDate?: string): {
  publishedAt: string;
  timeAgo: string;
  watTime: string;
  ts: number;
} {
  const d = pubDate ? new Date(pubDate) : new Date();
  const ts = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60_000));
  const timeAgo =
    diffMin < 60
      ? `${diffMin}m ago`
      : diffMin < 1440
        ? `${Math.floor(diffMin / 60)}h ago`
        : `${Math.floor(diffMin / 1440)}d ago`;
  const watTime = new Date(ts).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return {
    publishedAt: new Date(ts).toISOString(),
    timeAgo,
    watTime: `${watTime} WAT`,
    ts,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  let lat = parseFloat(searchParams.get("lat") ?? "");
  let lng = parseFloat(searchParams.get("lng") ?? "");
  const query = (searchParams.get("q") ?? "").trim();
  const stateParam = (searchParams.get("state") ?? "").trim();
  const daysAgoRaw = searchParams.get("newsDaysAgo");
  const newsDaysAgo =
    daysAgoRaw !== null && daysAgoRaw !== "" && !Number.isNaN(Number(daysAgoRaw))
      ? Math.max(0, Math.min(7, parseInt(daysAgoRaw, 10)))
      : null;

  const matchedState = stateParam
    ? NIGERIA_37_STATES.find(
        (s) => s.name.toLowerCase() === stateParam.toLowerCase()
      )
    : undefined;

  if (matchedState) {
    lat = matchedState.lat;
    lng = matchedState.lng;
  } else if (query && (Number.isNaN(lat) || Number.isNaN(lng))) {
    // 100% dynamic open-source geocoding via Nominatim (countrycodes=ng) + Photon biased to Nigeria
    const [nomRes, photonRes] = await Promise.allSettled([
      fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
          query
        )}&countrycodes=ng&addressdetails=1&limit=1`,
        {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "NaijaPulseOS/2.0 (opensource)" },
        }
      ),
      fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(
          `${query} Nigeria`
        )}&lat=9.0&lon=7.5&limit=3`,
        { signal: AbortSignal.timeout(4500) }
      ),
    ]);

    let found = false;
    if (nomRes.status === "fulfilled" && nomRes.value.ok) {
      try {
        const arr = (await nomRes.value.json()) as Array<{ lat?: string; lon?: string }>;
        if (arr[0]?.lat && arr[0]?.lon) {
          lat = parseFloat(arr[0].lat);
          lng = parseFloat(arr[0].lon);
          found = true;
        }
      } catch {}
    }
    if (!found && photonRes.status === "fulfilled" && photonRes.value.ok) {
      try {
        const pJson = (await photonRes.value.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: { countrycode?: string };
          }>;
        };
        const ngFeat =
          pJson.features?.find((f) => f.properties?.countrycode === "NG") ??
          pJson.features?.[0];
        const coords = ngFeat?.geometry?.coordinates;
        if (coords && coords.length >= 2) {
          lng = coords[0];
          lat = coords[1];
          found = true;
        }
      } catch {}
    }

    // Fallback to state capital only if neither Nominatim nor Photon matched
    if (!found) {
      const quickState = NIGERIA_37_STATES.find(
        (s) =>
          s.name.toLowerCase() === query.toLowerCase() ||
          s.capital.toLowerCase() === query.toLowerCase()
      );
      if (quickState) {
        lat = quickState.lat;
        lng = quickState.lng;
      }
    }
  }

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    lat = 6.5244;
    lng = 3.3792;
  }

  const googleGeoKey = process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_PLACES_API_KEY || "";
  const geoapifyKey = process.env.GEOAPIFY_API_KEY || "";

  const [revRes, photonRevRes, bdcRevRes, weatherRes, aqiRes, wikiRes, overpassRes, googleRevRes, geoapifyRevRes, nom16Res, nom14Res] = await Promise.allSettled([
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "NaijaPulseOS/2.0 (opensource)" },
      }
    ),
    fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`,
      { signal: AbortSignal.timeout(4500) }
    ),
    fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      { signal: AbortSignal.timeout(4500) }
    ),
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,shortwave_radiation,uv_index,visibility&hourly=precipitation_probability,precipitation&daily=sunrise,sunset&timezone=auto&forecast_days=1`,
      { signal: AbortSignal.timeout(4500) }
    ),
    fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=pm2_5,us_aqi`,
      { signal: AbortSignal.timeout(4500) }
    ),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=5&format=json`,
      { signal: AbortSignal.timeout(4500) }
    ),
    fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(
        `[out:json][timeout:4];(node(around:450,${lat},${lng})["name"];way(around:450,${lat},${lng})["highway"]["name"];way(around:450,${lat},${lng})["building"]["name"];);out center 12;`
      )}`,
      { signal: AbortSignal.timeout(4200) }
    ),
    googleGeoKey
      ? fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(googleGeoKey)}`,
          { signal: AbortSignal.timeout(7000) }
        )
      : Promise.resolve(null),
    geoapifyKey
      ? fetch(
          `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${encodeURIComponent(geoapifyKey)}`,
          { signal: AbortSignal.timeout(7000) }
        )
      : Promise.resolve(null),
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "NaijaPulseOS/3.0 (opensource)" },
      }
    ),
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`,
      {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "NaijaPulseOS/3.0 (opensource)" },
      }
    ),
  ]);

  let displayName = `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`;
  let street = "";
  let neighbourhood = "";
  let town = "";
  let lga = "";
  let city = matchedState?.capital ?? "";
  let state = matchedState?.name ?? "";
  let country = "Nigeria";
  let pinpoint = "";

  // Priority order for displayName: BigDataCloud > Photon > Nominatim
  // BigDataCloud is most accurate for Nigerian LGA/town resolution (adminLevel 6 detection)
  // Photon may give wrong Nigerian feature names (e.g., "Uba" bank instead of correct location)
  // Nominatim is fallback but often gives generic results

  // Collect results from all three geocoders in priority order
  let bdcDisplayName = "";
  let photonDisplayName = "";
  let nominatimDisplayName = "";

  if (bdcRevRes.status === "fulfilled" && bdcRevRes.value.ok) {
    try {
      const bdc = (await bdcRevRes.value.json()) as {
        locality?: string;
        city?: string;
        principalSubdivision?: string;
        localityInfo?: {
          administrative?: Array<{ name?: string; adminLevel?: number; order?: number }>;
        };
      };
      // Build displayName from BigDataCloud data
      const bdcTown = bdc.locality || bdc.city || "";
      const bdcLga = bdc.localityInfo?.administrative?.find(
        (ad) => ad.adminLevel === 6 || (ad.name && /local government|south|north|east|west|municipal/i.test(ad.name))
      )?.name;
      const bdcState = bdc.principalSubdivision?.replace(/\s+State$/i, "") || state;
      const bdcParts = [bdcTown, bdcLga, bdcState, "Nigeria"].filter(Boolean).join(", ");
      if (bdcParts) bdcDisplayName = bdcParts;
      
      // BigDataCloud locality/city is more accurate for Nigerian towns (e.g. Atani/Okpoko vs Fegge)
      if (bdcTown) {
        town = bdcTown;
        if (!pinpoint || pinpoint === "Fegge") {
          pinpoint = bdcTown;
        }
      }
      if (!state && bdc.principalSubdivision) {
        state = bdc.principalSubdivision.replace(/\s+State$/i, "");
      }
      // BigDataCloud adminLevel 6 in Nigeria is typically LGA
      const bdcLgaFromAdmin = bdc.localityInfo?.administrative?.find(
        (ad) => ad.adminLevel === 6 || (ad.name && /local government|south|north|east|west|municipal/i.test(ad.name))
      )?.name;
      if (!lga && bdcLgaFromAdmin) {
        lga = bdcLgaFromAdmin.replace(/\s+Local Government Area$/i, "");
      }
    } catch {
      // ignore
    }
  }

  if (photonRevRes.status === "fulfilled" && photonRevRes.value.ok) {
    try {
      const pRev = (await photonRevRes.value.json()) as {
        features?: Array<{
          properties?: {
            name?: string;
            street?: string;
            district?: string;
            locality?: string;
            city?: string;
            county?: string;
            state?: string;
          };
        }>;
      };
      const p = pRev.features?.[0]?.properties;
      if (p) {
        // Build displayName from Photon data
        const pTown = p.city || p.locality || "";
        const pCounty = p.county || "";
        const pState = p.state || "";
        const pParts = [pTown, pCounty, pState, "Nigeria"].filter(Boolean).join(", ");
        if (pParts) photonDisplayName = pParts;
        
        // Cross-enrich missing Street, Town, or LGA
        if (!street && p.street) street = p.street;
        if (!neighbourhood && (p.district || p.locality)) {
          neighbourhood = p.district ?? p.locality ?? "";
        }
        if (!lga && p.county) lga = p.county;
        if (!town && (p.city || p.locality || p.district)) {
          town = p.city ?? p.locality ?? p.district ?? "";
        }
        if (!state && p.state) state = p.state;
        if (!pinpoint && (p.name || p.street)) {
          pinpoint = [p.name, p.street].filter(Boolean).join(" · ");
        }
      }
    } catch {
      // ignore
    }
  }

  if (revRes.status === "fulfilled" && revRes.value.ok) {
    try {
      const rJson = (await revRes.value.json()) as {
        name?: string;
        display_name?: string;
        address?: {
          house_number?: string;
          road?: string;
          pedestrian?: string;
          residential?: string;
          commercial?: string;
          amenity?: string;
          building?: string;
          shop?: string;
          quarter?: string;
          suburb?: string;
          neighbourhood?: string;
          hamlet?: string;
          village?: string;
          town?: string;
          city_district?: string;
          city?: string;
          county?: string;
          state_district?: string;
          municipality?: string;
          state?: string;
          country?: string;
        };
      };
      const a = rJson.address ?? {};
      const roadName = a.road ?? a.pedestrian ?? a.residential ?? a.commercial ?? "";
      street = [a.house_number, roadName].filter(Boolean).join(" ") || roadName;
      neighbourhood =
        a.neighbourhood ?? a.quarter ?? a.suburb ?? a.hamlet ?? "";
      // Nigerian LGAs appear in county, state_district, municipality, or city_district in OSM
      lga =
        a.county ??
        a.state_district ??
        a.municipality ??
        a.city_district ??
        "";
      state = matchedState?.name ?? a.state ?? "";
      const resolvedStateMeta =
        matchedState ??
        NIGERIA_37_STATES.find((s) =>
          state.toLowerCase().includes(s.name.toLowerCase())
        );
      if (!town || town.toLowerCase() === "nigeria") {
        town =
          a.town ??
          a.village ??
          a.city ??
          a.suburb ??
          a.neighbourhood ??
          lga ??
          resolvedStateMeta?.capital ??
          state ??
          "";
      }
      city =
        resolvedStateMeta?.capital ??
        a.city ??
        a.town ??
        a.village ??
        (state && state.toLowerCase() !== "nigeria" ? state : "");
      country = a.country ?? "Nigeria";
      if (!pinpoint) {
        pinpoint =
          [rJson.name, street, a.amenity || a.building || a.shop, neighbourhood]
            .filter(Boolean)
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .slice(0, 2)
            .join(" · ");
      }
      if (rJson.display_name) nominatimDisplayName = rJson.display_name;
    } catch {
      // ignore
    }
  }

  // Use displayName in priority order: BigDataCloud > Photon > Nominatim
  if (bdcDisplayName) displayName = bdcDisplayName;
  else if (photonDisplayName) displayName = photonDisplayName;
  else if (nominatimDisplayName) displayName = nominatimDisplayName;
  if (photonRevRes.status === "fulfilled" && photonRevRes.value.ok) {
    try {
      const pRev = (await photonRevRes.value.json()) as {
        features?: Array<{
          properties?: {
            name?: string;
            street?: string;
            district?: string;
            locality?: string;
            city?: string;
            county?: string;
            state?: string;
          };
        }>;
      };
      const p = pRev.features?.[0]?.properties;
      if (p) {
        if (!street && p.street) street = p.street;
        if (!neighbourhood && (p.district || p.locality)) {
          neighbourhood = p.district ?? p.locality ?? "";
        }
        if (!lga && p.county) lga = p.county;
        if (!town && (p.city || p.locality || p.district)) {
          town = p.city ?? p.locality ?? p.district ?? "";
        }
        if (!state && p.state) state = p.state;
        if (!pinpoint && (p.name || p.street)) {
          pinpoint = [p.name, p.street].filter(Boolean).join(" · ");
        }
      }
    } catch {
      // ignore
    }
  }

  if (bdcRevRes.status === "fulfilled" && bdcRevRes.value.ok) {
    try {
      const bdc = (await bdcRevRes.value.json()) as {
        locality?: string;
        city?: string;
        principalSubdivision?: string;
        localityInfo?: {
          administrative?: Array<{ name?: string; adminLevel?: number; order?: number }>;
        };
      };
      if (!town && (bdc.locality || bdc.city)) {
        town = bdc.locality || bdc.city || "";
      }
      if (!state && bdc.principalSubdivision) {
        state = bdc.principalSubdivision.replace(/\s+State$/i, "");
      }
      // BigDataCloud adminLevel 6 in Nigeria is typically LGA
      const bdcLga = bdc.localityInfo?.administrative?.find(
        (ad) => ad.adminLevel === 6 || (ad.name && /local government|south|north|east|west|municipal/i.test(ad.name))
      )?.name;
      if (!lga && bdcLga) {
        lga = bdcLga.replace(/\s+Local Government Area$/i, "");
      }
    } catch {
      // ignore
    }
  }

  // Google Maps Geocoding API (highest street-level accuracy when GOOGLE_MAPS_API_KEY / GOOGLE_PLACES_API_KEY is configured)
  if (googleRevRes.status === "fulfilled" && googleRevRes.value && googleRevRes.value.ok) {
    try {
      const gJson = (await googleRevRes.value.json()) as {
        status?: string;
        results?: Array<{
          formatted_address?: string;
          address_components?: Array<{ long_name: string; types: string[] }>;
        }>;
      };
      const top = gJson.status === "OK" ? gJson.results?.[0] : undefined;
      if (top?.address_components) {
        const getComp = (type: string) =>
          top.address_components?.find((c) => c.types.includes(type))?.long_name || "";
        const gNum = getComp("street_number");
        const gRoute = getComp("route");
        const gSub = getComp("sublocality_level_1") || getComp("sublocality") || getComp("neighborhood");
        const gLoc = getComp("locality");
        const gLga = getComp("administrative_area_level_2");
        const gState = getComp("administrative_area_level_1").replace(/\s+State$/i, "");
        if (gRoute) street = [gNum, gRoute].filter(Boolean).join(" ");
        if (gSub) neighbourhood = gSub;
        if (gLoc) town = gLoc;
        if (gLga) lga = gLga;
        if (gState && !state) state = gState;
        if (top.formatted_address) displayName = top.formatted_address;
        if (street || neighbourhood) {
          pinpoint = [street, neighbourhood || town].filter(Boolean).join(" · ");
        }
      }
    } catch {
      // ignore
    }
  }

  // Geoapify Commercial Reverse Geocoding (active via GEOAPIFY_API_KEY — resolves Nigerian highways & LGAs like A232 / Onitsha South)
  if (geoapifyRevRes.status === "fulfilled" && geoapifyRevRes.value && geoapifyRevRes.value.ok) {
    try {
      const gaJson = (await geoapifyRevRes.value.json()) as {
        features?: Array<{
          properties?: {
            street?: string;
            housenumber?: string;
            suburb?: string;
            district?: string;
            city?: string;
            county?: string;
            state?: string;
            formatted?: string;
          };
        }>;
      };
      const gp = gaJson.features?.[0]?.properties;
      if (gp) {
        const gaStreet = [gp.housenumber, gp.street].filter(Boolean).join(" ").trim();
        if (!street && gaStreet) street = gaStreet;
        if (!neighbourhood && (gp.suburb || gp.district)) {
          neighbourhood = gp.suburb || gp.district || "";
        }
        if (gp.county && (!lga || lga.toLowerCase() === town.toLowerCase())) {
          lga = gp.county.replace(/\s+Local Government Area$/i, "");
        }
        if (!town && (gp.suburb || gp.city)) {
          town = gp.suburb || gp.city || "";
        }
        if (!state && gp.state) {
          state = gp.state.replace(/\s+State$/i, "");
        }
        if (street && (!pinpoint || pinpoint === town)) {
          pinpoint = [street, neighbourhood || town || lga].filter(Boolean).join(" · ");
        }
      }
    } catch {
      // ignore
    }
  }

  // Nominatim zoom=14 + zoom=16 town/suburb precision (prevents BigDataCloud LGA-wide names like "Atani" from masking "Okpoko")
  if (nom14Res.status === "fulfilled" && nom14Res.value && nom14Res.value.ok) {
    try {
      const n14 = (await nom14Res.value.json()) as { address?: Record<string, string> };
      const a14 = n14.address ?? {};
      const exactTown = a14.suburb || a14.town || a14.village || a14.city_district || "";
      if (exactTown) {
        town = exactTown;
        if (!neighbourhood) neighbourhood = exactTown;
        if (!pinpoint || /atani|fegge/i.test(pinpoint)) {
          pinpoint = [street, exactTown].filter(Boolean).join(" · ") || exactTown;
        }
      }
      if (a14.county) {
        lga = a14.county;
      }
      if (a14.state && !state) {
        state = a14.state.replace(/\s+State$/i, "");
      }
    } catch {
      // ignore
    }
  }

  if (nom16Res.status === "fulfilled" && nom16Res.value && nom16Res.value.ok) {
    try {
      const n16 = (await nom16Res.value.json()) as {
        address?: Record<string, string>;
      };
      const a16 = n16.address ?? {};
      const zoneName =
        a16.residential ||
        a16.neighbourhood ||
        a16.quarter ||
        a16.commercial ||
        "";
      const subName = a16.suburb || a16.town || a16.village || "";
      if (!neighbourhood && (zoneName || subName)) {
        neighbourhood = [zoneName, subName].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(", ");
      }
      if (a16.county && (!lga || lga.toLowerCase() === town.toLowerCase())) {
        lga = a16.county;
      }
      if (zoneName && (!pinpoint || pinpoint === town)) {
        pinpoint = [zoneName, town || subName].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(" · ");
      }
    } catch {
      // ignore
    }
  }

  // OSRM nearest-road fallback when Nominatim/Photon leave street blank (fast <300ms vs Overpass)
  if (!street && Number.isFinite(lat) && Number.isFinite(lng)) {
    try {
      const osrmRes = await fetch(
        `https://router.project-osrm.org/nearest/v1/driving/${lng},${lat}?number=8`,
        { signal: AbortSignal.timeout(2500) }
      );
      let namedRoad: { name?: string; distance?: number } | undefined;
      if (osrmRes.ok) {
        const osrmJson = (await osrmRes.json()) as {
          waypoints?: Array<{ name?: string; distance?: number }>;
        };
        namedRoad = (osrmJson.waypoints ?? []).find((w) => w.name && w.name.trim().length > 1);
      }
      // If immediate residential lanes are unnamed in OSM, probe ~450m cardinal offsets for nearest named arterial road
      if (!namedRoad) {
        const offsets = [
          [lat + 0.004, lng],
          [lat - 0.004, lng],
          [lat, lng + 0.004],
          [lat, lng - 0.004],
        ];
        const probes = await Promise.allSettled(
          offsets.map(([pLat, pLng]) =>
            fetch(`https://router.project-osrm.org/nearest/v1/driving/${pLng},${pLat}?number=3`, {
              signal: AbortSignal.timeout(2000),
            }).then((r) => (r.ok ? r.json() : null))
          )
        );
        for (const p of probes) {
          if (p.status !== "fulfilled" || !p.value) continue;
          const hit = ((p.value as { waypoints?: Array<{ name?: string; distance?: number }> }).waypoints ?? []).find(
            (w) => w.name && w.name.trim().length > 1
          );
          if (hit) {
            namedRoad = { name: hit.name, distance: 450 };
            break;
          }
        }
      }
      if (namedRoad?.name) {
        const distLabel = typeof namedRoad.distance === "number" && namedRoad.distance > 120
          ? `Off ${namedRoad.name} (~${Math.round(namedRoad.distance)}m)`
          : namedRoad.name;
        street = distLabel;
        if (!pinpoint || pinpoint === town) {
          pinpoint = [distLabel, neighbourhood || town].filter(Boolean).join(" · ");
        }
      }
    } catch {
      // ignore
    }
  }

  let temperatureC: number | null = null;
  let apparentTemperatureC: number | null = null;
  let humidity: number | null = null;
  let windKmh: number | null = null;
  let solarWm2: number | null = null;
  let uvIndex: number | null = null;
  let visibilityKm: number | null = null;
  let sunrise = "";
  let sunset = "";
  const rainRadar: Array<{ time: string; prob: number; mm: number }> = [];

  if (weatherRes.status === "fulfilled" && weatherRes.value.ok) {
    try {
      const wJson = (await weatherRes.value.json()) as {
        current?: {
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          shortwave_radiation?: number;
          uv_index?: number;
          visibility?: number;
        };
        hourly?: {
          time?: string[];
          precipitation_probability?: number[];
          precipitation?: number[];
        };
        daily?: {
          sunrise?: string[];
          sunset?: string[];
        };
      };
      temperatureC = wJson.current?.temperature_2m ?? null;
      apparentTemperatureC = wJson.current?.apparent_temperature ?? null;
      humidity = wJson.current?.relative_humidity_2m ?? null;
      windKmh = wJson.current?.wind_speed_10m ?? null;
      solarWm2 = wJson.current?.shortwave_radiation ?? null;
      uvIndex = wJson.current?.uv_index ?? null;
      visibilityKm =
        typeof wJson.current?.visibility === "number"
          ? Math.round((wJson.current.visibility / 1000) * 10) / 10
          : null;
      sunrise = wJson.daily?.sunrise?.[0]?.slice(11, 16) ?? "";
      sunset = wJson.daily?.sunset?.[0]?.slice(11, 16) ?? "";
      const times = wJson.hourly?.time ?? [];
      const probs = wJson.hourly?.precipitation_probability ?? [];
      const mms = wJson.hourly?.precipitation ?? [];
      const nowHour = new Date().toLocaleString("en-GB", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        hour12: false,
      });
      const startIdx = Math.max(
        0,
        times.findIndex((t) => t.slice(11, 13) >= nowHour)
      );
      for (let i = startIdx; i < Math.min(times.length, startIdx + 6); i++) {
        rainRadar.push({
          time: times[i].slice(11, 16),
          prob: probs[i] ?? 0,
          mm: Number((mms[i] ?? 0).toFixed(1)),
        });
      }
    } catch {
      // ignore
    }
  }

  let pm25: number | null = null;
  let usAqi: number | null = null;
  if (aqiRes.status === "fulfilled" && aqiRes.value.ok) {
    try {
      const aJson = (await aqiRes.value.json()) as {
        current?: { pm2_5?: number; us_aqi?: number };
      };
      pm25 = aJson.current?.pm2_5 ?? null;
      usAqi = aJson.current?.us_aqi ?? null;
    } catch {
      // ignore
    }
  }

  const nearbyPlaces: Array<{ title: string; distM: number; url: string }> = [];
  // Prioritize ultra-close OpenStreetMap Overpass landmarks (50m–1500m) FIRST
  if (overpassRes.status === "fulfilled" && overpassRes.value.ok) {
    try {
      const ov = (await overpassRes.value.json()) as {
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: { name?: string; highway?: string; amenity?: string };
        }>;
      };
      const seen = new Set<string>();
      const osmItems: Array<{ title: string; distM: number; url: string }> = [];
      for (const el of ov.elements ?? []) {
        const nm = el.tags?.name?.trim();
        if (!nm || seen.has(nm.toLowerCase())) continue;
        seen.add(nm.toLowerCase());
        const eLat = el.lat ?? el.center?.lat;
        const eLng = el.lon ?? el.center?.lon;
        const distM =
          eLat != null && eLng != null
            ? Math.max(
                30,
                Math.round(
                  6371000 *
                    2 *
                    Math.atan2(
                      Math.sqrt(
                        Math.sin(((eLat - lat) * Math.PI) / 360) ** 2 +
                          Math.cos((lat * Math.PI) / 180) *
                            Math.cos((eLat * Math.PI) / 180) *
                            Math.sin(((eLng - lng) * Math.PI) / 360) ** 2
                      ),
                      Math.sqrt(
                        1 -
                          (Math.sin(((eLat - lat) * Math.PI) / 360) ** 2 +
                            Math.cos((lat * Math.PI) / 180) *
                              Math.cos((eLat * Math.PI) / 180) *
                              Math.sin(((eLng - lng) * Math.PI) / 360) ** 2)
                      )
                    )
                )
              )
            : 250;
        if (!pinpoint) {
          pinpoint = `${nm}${el.tags?.amenity ? ` (${el.tags.amenity})` : ""}`;
        }
        osmItems.push({
          title: `${nm}${el.tags?.amenity ? ` (${el.tags.amenity})` : " (Road)"}`,
          distM,
          url: `https://www.openstreetmap.org/?mlat=${eLat ?? lat}&mlon=${eLng ?? lng}#map=17/${eLat ?? lat}/${eLng ?? lng}`,
        });
      }
      osmItems.sort((a, b) => a.distM - b.distM);
      nearbyPlaces.push(...osmItems.slice(0, 6));
    } catch {
      // ignore
    }
  }

  // Only supplement with Wikipedia GeoSearch if OpenStreetMap returned fewer than 4 close places
  if (nearbyPlaces.length < 4 && wikiRes.status === "fulfilled" && wikiRes.value.ok) {
    try {
      const wk = (await wikiRes.value.json()) as {
        query?: {
          geosearch?: Array<{ pageid: number; title: string; dist: number }>;
        };
      };
      const seen = new Set(nearbyPlaces.map((p) => p.title.toLowerCase()));
      for (const p of wk.query?.geosearch ?? []) {
        if (seen.has(p.title.toLowerCase())) continue;
        nearbyPlaces.push({
          title: p.title,
          distM: Math.round(p.dist),
          url: `https://en.wikipedia.org/?curid=${p.pageid}`,
        });
        if (nearbyPlaces.length >= 6) break;
      }
    } catch {
      // ignore
    }
  }

  // Specific town/city + LGA query first, falling back to State keywords so town-level news is prioritized
  const stateDef = NIGERIA_37_STATES.find(
    (s) =>
      state.toLowerCase().includes(s.name.toLowerCase()) ||
      city.toLowerCase().includes(s.capital.toLowerCase())
  );
  const specificTerm = query || (town && town !== stateDef?.capital ? town : city && city !== stateDef?.capital ? city : "");
  const localQuery = specificTerm
    ? `("${specificTerm}" OR "${lga || specificTerm}") ${state || "Nigeria"}`
    : stateDef
      ? `(${stateDef.keywords}) Nigeria`
      : [state || city, "Nigeria"].filter(Boolean).join(" ");

  const localNews: Array<{
    title: string;
    source: string;
    url: string;
    timeAgo: string;
    watTime: string;
    ts: number;
  }> = [];

  let gnDateFilter = "when:1d";
  if (newsDaysAgo !== null) {
    if (newsDaysAgo === 0) {
      gnDateFilter = "when:1d";
    } else {
      const startMs = Date.now() - newsDaysAgo * 86_400_000;
      const endMs = startMs + 86_400_000;
      const afterStr = new Date(startMs).toISOString().slice(0, 10);
      const beforeStr = new Date(endMs).toISOString().slice(0, 10);
      gnDateFilter = `after:${afterStr} before:${beforeStr}`;
    }
  }

  try {
    const cleanState = state.replace(/\s+state$/i, "").trim();
    const todayStateQuery = cleanState && cleanState.toLowerCase() !== "nigeria" ? `${cleanState} Nigeria when:3d` : `Nigeria breaking news when:1d`;
    const deepLgaQuery = lga && cleanState ? `${lga} ${cleanState} Nigeria when:7d` : `${localQuery} when:7d`;
    const ruralCivicQuery = cleanState && cleanState.toLowerCase() !== "nigeria"
      ? `(agriculture OR flood OR road OR clinic OR power OR security OR market) ${cleanState} Nigeria when:14d`
      : `(agriculture OR flood OR rural OR road OR clinic) Nigeria when:14d`;
    const urls = [
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${localQuery} ${gnDateFilter}`)}&hl=en-NG&gl=NG&ceid=NG:en`,
      ...(newsDaysAgo === null || newsDaysAgo === 0
        ? [
            `https://news.google.com/rss/search?q=${encodeURIComponent(todayStateQuery)}&hl=en-NG&gl=NG&ceid=NG:en`,
            `https://news.google.com/rss/search?q=${encodeURIComponent(deepLgaQuery)}&hl=en-NG&gl=NG&ceid=NG:en`,
            `https://news.google.com/rss/search?q=${encodeURIComponent(ruralCivicQuery)}&hl=en-NG&gl=NG&ceid=NG:en`,
          ]
        : []),
    ];
    const gnResponses = await Promise.allSettled(
      urls.map((u) => fetch(u, { signal: AbortSignal.timeout(4500), cache: "no-store" }))
    );
    const seenTitles = new Set<string>();
    const PAYWALL_SOURCES = /africa report|financial times|bloomberg|wall street journal|economist|nytimes/i;

    for (const r of gnResponses) {
      if (r.status !== "fulfilled" || !r.value.ok) continue;
      const xml = await r.value.text();
      const parsed = xmlParser.parse(xml) as {
        rss?: {
          channel?: {
            item?: Array<{
              title?: string;
              link?: string;
              pubDate?: string;
              source?: string | { "#text"?: string };
            }>;
          };
        };
      };
      const items = parsed?.rss?.channel?.item ?? [];
      const arr = Array.isArray(items) ? items : [items];
      arr.slice(0, 35).forEach((it) => {
        const rawSrc =
          typeof it.source === "string"
            ? it.source
            : it.source?.["#text"] ?? "Local News";
        if (PAYWALL_SOURCES.test(rawSrc)) return;
        let t = stripHtml(it.title ?? "");
        if (!t || t.length < 16) return;
        if (rawSrc && t.endsWith(` - ${rawSrc}`)) {
          t = t.slice(0, -(` - ${rawSrc}`).length).trim();
        }
        const key = t.toLowerCase().slice(0, 60);
        if (seenTitles.has(key)) return;
        seenTitles.add(key);
        const ti = formatTimeInfo(it.pubDate);
        localNews.push({
          title: t,
          source: rawSrc,
          url: typeof it.link === "string" ? it.link : "https://news.google.com",
          timeAgo: ti.timeAgo,
          watTime: ti.watTime,
          ts: ti.ts,
        });
      });
    }
    // Strictly newest first!
    localNews.sort((a, b) => b.ts - a.ts);
  } catch {
    // ignore
  }

  // Generate plain-language location-aware Weather, AQI, Solar & Rain Advisory
  const tips: string[] = [];
  let severity: "NORMAL" | "CAUTION" | "ALERT" = "NORMAL";
  const areaLabel = town || city || state || "your location";

  if (usAqi !== null && usAqi > 150) {
    severity = "ALERT";
    tips.push(`High Harmattan/Dust Haze (AQI ${usAqi}, PM2.5 ${pm25 ?? "--"} µg/m³): wear a mask outdoors & keep windows shut if sensitive.`);
  } else if (usAqi !== null && usAqi > 100) {
    severity = "CAUTION";
    tips.push(`Moderate Dust/Haze (AQI ${usAqi}): limit intense outdoor cardio & rinse eyes after commuting.`);
  } else if (usAqi !== null) {
    tips.push(`Clean Air (AQI ${usAqi}): safe for outdoor sports, errands & commuting.`);
  }

  if (temperatureC !== null && temperatureC >= 35) {
    if (severity === "NORMAL") severity = "CAUTION";
    tips.push(`High Heat (${temperatureC}°C): drink water often, wear light breathable clothes & avoid midday sun.`);
  } else if (temperatureC !== null && temperatureC <= 22) {
    tips.push(`Cool Weather (${temperatureC}°C): carry a light layer for early morning or evening breeze.`);
  } else if (temperatureC !== null) {
    tips.push(`Warm Weather (${temperatureC}°C): comfortable conditions with ${humidity ?? "--"}% humidity.`);
  }

  const peakRain = rainRadar.reduce(
    (best, r) => (r.prob > best.prob ? r : best),
    { time: "", prob: 0, mm: 0 }
  );
  if (peakRain.prob >= 60) {
    severity = "ALERT";
    tips.push(`Rain/Storm Likely around ${peakRain.time} (${peakRain.prob}% chance): carry an umbrella & avoid flood-prone roads.`);
  } else if (peakRain.prob >= 35) {
    if (severity === "NORMAL") severity = "CAUTION";
    tips.push(`Possible Showers around ${peakRain.time} (${peakRain.prob}% chance): plan outdoor movement accordingly.`);
  } else if (rainRadar.length > 0) {
    tips.push(`Dry Sky Ahead: low rain risk (<${Math.max(10, peakRain.prob)}%) over the next 6 hours.`);
  }

  if (solarWm2 !== null && solarWm2 >= 600) {
    tips.push(`Strong Solar Window (${solarWm2} W/m², UV ${uvIndex ?? "--"}): peak inverter/solar panel charging; use shade outdoors.`);
  } else if (windKmh !== null && windKmh >= 22) {
    tips.push(`Breezy Winds (${windKmh} km/h): secure loose outdoor items & expect dust lift.`);
  }

  const headline =
    severity === "ALERT"
      ? `WEATHER ALERT FOR ${areaLabel.toUpperCase()}`
      : severity === "CAUTION"
        ? `WEATHER ADVISORY // ${areaLabel.toUpperCase()}`
        : `CLEAR ADVISORY // ${areaLabel.toUpperCase()}`;

  const summary = tips.join(" ");
  const pidginSummary = `${areaLabel} dey ${temperatureC ?? "--"}°C right now${
    usAqi !== null && usAqi > 100 ? ` with Harmattan/dust (AQI ${usAqi})` : ""
  }. ${
    peakRain.prob >= 50
      ? `Rain fit fall around ${peakRain.time} (${peakRain.prob}%), carry umbrella!`
      : "No heavy rain for the next 6 hours."
  }`;

  const nearestAirport = findNearestAirport(lat, lng);
  const flightVisibilityRisk: "CLEAR" | "HAZY" | "LOW VISIBILITY" =
    (visibilityKm !== null && visibilityKm < 3) || (usAqi !== null && usAqi >= 200)
      ? "LOW VISIBILITY"
      : (visibilityKm !== null && visibilityKm < 8) || (usAqi !== null && usAqi >= 120)
        ? "HAZY"
        : "CLEAR";

  const dayStatus = getNigeriaDayStatus();
  const bankGovStatus = evaluateBusinessOpenStatus({
    openingHours: "8:00 AM",
    closingHours: "4:00 PM",
    type: "bank",
    name: "Commercial Bank & State Secretariat",
  });
  const outdoorSafety =
    (apparentTemperatureC ?? temperatureC ?? 0) >= 37 || (uvIndex ?? 0) >= 8
      ? "HIGH UV / HEAT STRESS — hydrate & wear shade"
      : (uvIndex ?? 0) >= 5
        ? "MODERATE UV — sun protection advised"
        : "SAFE OUTDOOR CONDITIONS";

  const stateDirectory = lookupStateLocalDirectory(stateDef?.name || state);
  const peakRainProb = rainRadar.reduce((m, r) => Math.max(m, r.prob), 0);
  const postHarvestAdvisory = buildPostHarvestAdvisory(humidity, temperatureC, peakRainProb);

  // Discover all adjoining suburbs, corridors & landmarks (~2km around coordinate)
  const adjoiningLocations: string[] = [];
  const adjSeen = new Set<string>([(town || city || "").toLowerCase()]);
  const pushAdj = (label?: string) => {
    const clean = (label || "").replace(/\s*\(Road\)\s*$/i, "").trim();
    if (!clean || clean.length < 2) return;
    const key = clean.toLowerCase();
    if (adjSeen.has(key)) return;
    adjSeen.add(key);
    adjoiningLocations.push(clean);
  };
  if (street) pushAdj(street);
  if (lga) pushAdj(lga);
  try {
    const cardinals = [
      [lat + 0.018, lng],
      [lat - 0.018, lng],
      [lat, lng + 0.018],
      [lat, lng - 0.018],
    ];
    const adjRes = await Promise.allSettled(
      cardinals.map(([aLat, aLng]) =>
        fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${aLat}&lon=${aLng}&zoom=14&addressdetails=1`,
          { signal: AbortSignal.timeout(2500), headers: { "User-Agent": "NaijaPulseOS/3.0 (opensource)" } }
        ).then((r) => (r.ok ? r.json() : null))
      )
    );
    for (const r of adjRes) {
      if (r.status !== "fulfilled" || !r.value) continue;
      const addr = (r.value as { address?: Record<string, string> }).address ?? {};
      pushAdj(addr.suburb || addr.town || addr.village || addr.city_district);
      pushAdj(addr.neighbourhood || addr.quarter);
    }
  } catch {
    // ignore
  }
  for (const np of nearbyPlaces) pushAdj(np.title);

  return NextResponse.json({
    lat,
    lng,
    displayName,
    pinpoint: pinpoint || street || neighbourhood || `${lat.toFixed(6)}°, ${lng.toFixed(6)}°`,
    adjoiningLocations: adjoiningLocations.slice(0, 10),
    street,
    neighbourhood,
    town: town || city,
    lga,
    city,
    state: stateDef?.name || state,
    country,
    weather: {
      temperatureC,
      apparentTemperatureC,
      humidity,
      windKmh,
      solarWm2,
      uvIndex,
      visibilityKm,
      sunrise,
      sunset,
      rainRadar,
    },
    nationwideIntel: {
      nearestAirport: {
        ...nearestAirport,
        visibilityKm,
        flightRisk: flightVisibilityRisk,
      },
      outdoorSafety,
      postHarvestAdvisory,
      disco: stateDirectory.disco,
      energy: stateDirectory.energy,
      stateClub: stateDirectory.club,
      legalAidPhone: stateDirectory.legalAidPhone,
      civicSchedule: {
        isHoliday: dayStatus.isHoliday,
        holidayName: dayStatus.holidayName,
        isWeekend: dayStatus.isWeekend,
        bankGovOpen: bankGovStatus.open,
        bankGovLabel: bankGovStatus.label,
        bankGovHours: bankGovStatus.displayHours || "8:00 AM – 4:00 PM",
      },
    },
    weatherAdvisory: {
      headline,
      summary,
      pidginSummary,
      tips,
      severity,
    },
    airQuality: {
      pm25,
      usAqi,
    },
    nearbyPlaces,
    localNews: (await validatePremiumBatch("news", localNews)).slice(0, 30),
    fetchedAt: new Date().toISOString(),
  });
}
