import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

interface PlaceItem {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  distanceKm: number;
  phone: string;
  hours: string;
  address: string;
}

export async function GET(req: NextRequest) {
  const lat = parseFloat(req.nextUrl.searchParams.get("lat") || "6.5244");
  const lng = parseFloat(req.nextUrl.searchParams.get("lng") || "3.3792");
  const city = req.nextUrl.searchParams.get("city") || "Lagos";

  const bbox = `${lng - 0.08},${lat - 0.08},${lng + 0.08},${lat + 0.08}`;

  const overpassQuery = `[out:json][timeout:10];(
    nwr(around:6000,${lat},${lng})["amenity"~"cinema|nightclub|bar|pub|restaurant|cafe|fast_food|theatre|events_venue|arts_centre|pharmacy|hospital|clinic|bank|fuel|marketplace|school|police"]["name"];
    nwr(around:6000,${lat},${lng})["shop"]["name"];
    nwr(around:6000,${lat},${lng})["tourism"~"hotel|guest_house|attraction"]["name"];
    nwr(around:6000,${lat},${lng})["leisure"~"park|water_park|amusement_arcade|bowling_alley"]["name"];
  );out center 80;`;

  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(`${city} Nigeria concert OR festival OR party OR event`)}&hl=en-NG&gl=NG&ceid=NG:en`;

  const fetchOverpass = (endpoint: string) =>
    fetch(endpoint, {
      method: "POST",
      body: `data=${encodeURIComponent(overpassQuery)}`,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        "User-Agent": "NaijaPulseOS/1.0",
      },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("overpass"))));

  const fetchPhotonCat = (q: string) =>
    fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&limit=8`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

  const geoapifyKey = process.env.GEOAPIFY_API_KEY;
  const geoapifyPromise = geoapifyKey
    ? fetch(
        `https://api.geoapify.com/v2/places?categories=commercial,catering,healthcare,accommodation,entertainment,service.financial&filter=circle:${lng},${lat},8000&bias=proximity:${lng},${lat}&limit=30&apiKey=${geoapifyKey}`,
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    : Promise.resolve(null);

  const [osmRes, wikiRes, rssRes, geoapifyRes, ...photonCats] = await Promise.allSettled([
    Promise.any([
      fetchOverpass("https://overpass-api.de/api/interpreter"),
      fetchOverpass("https://overpass.kumi.systems/api/interpreter"),
    ]).catch(() => null),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=12&format=json`,
      { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "NaijaPulseOS/1.0" }, cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(rssUrl, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }).then((r) => (r.ok ? r.text() : "")),
    geoapifyPromise,
    fetchPhotonCat("pharmacy"),
    fetchPhotonCat("hotel"),
    fetchPhotonCat("market"),
    fetchPhotonCat("bank"),
    fetchPhotonCat("hospital"),
    fetchPhotonCat("restaurant"),
  ]);

  const places: PlaceItem[] = [];
  const seen = new Set<string>();

  const pushPlace = (p: PlaceItem) => {
    const key = p.name.trim().toLowerCase();
    if (!key || p.distanceKm > 12 || seen.has(key)) return;
    seen.add(key);
    places.push(p);
  };

  if (geoapifyRes.status === "fulfilled" && Array.isArray(geoapifyRes.value?.features)) {
    for (const f of geoapifyRes.value.features as Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: { place_id?: string; name?: string; categories?: string[]; address_line2?: string; datasource?: { raw?: { phone?: string; opening_hours?: string } } };
    }>) {
      const name = f.properties?.name;
      const coords = f.geometry?.coordinates;
      if (!name || !coords) continue;
      const [gLng, gLat] = coords;
      const rawCat = f.properties?.categories?.[0]?.split(".").pop() || "business";
      pushPlace({
        id: `geo-${f.properties?.place_id ?? places.length}`,
        name,
        category: rawCat.replace(/_/g, " ").toUpperCase(),
        lat: gLat,
        lng: gLng,
        distanceKm: haversineKm(lat, lng, gLat, gLng),
        phone: f.properties?.datasource?.raw?.phone || "",
        hours: f.properties?.datasource?.raw?.opening_hours || "",
        address: f.properties?.address_line2 || city,
      });
    }
  }

  if (osmRes.status === "fulfilled" && osmRes.value?.elements) {
    for (const el of osmRes.value.elements as Array<{
      id: number;
      lat?: number;
      lon?: number;
      center?: { lat?: number; lon?: number };
      tags?: Record<string, string>;
    }>) {
      const name = el.tags?.name;
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!name || elLat == null || elLng == null) continue;
      const cat = el.tags?.amenity || el.tags?.shop || el.tags?.tourism || el.tags?.leisure || "business";
      pushPlace({
        id: `osm-${el.id}`,
        name,
        category: cat.replace(/_/g, " ").toUpperCase(),
        lat: elLat,
        lng: elLng,
        distanceKm: haversineKm(lat, lng, elLat, elLng),
        phone: el.tags?.phone || el.tags?.["contact:phone"] || "",
        hours: el.tags?.opening_hours || "",
        address: el.tags?.["addr:street"] || el.tags?.["addr:city"] || city,
      });
    }
  }

  for (const pr of photonCats) {
    if (pr.status !== "fulfilled" || !Array.isArray(pr.value?.features)) continue;
    for (const f of pr.value.features as Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: { osm_id?: number; name?: string; osm_value?: string; street?: string; city?: string };
    }>) {
      const name = f.properties?.name;
      const coords = f.geometry?.coordinates;
      if (!name || !coords) continue;
      const [pLng, pLat] = coords;
      pushPlace({
        id: `ph-${f.properties?.osm_id ?? places.length}`,
        name,
        category: (f.properties?.osm_value || "PLACE").replace(/_/g, " ").toUpperCase(),
        lat: pLat,
        lng: pLng,
        distanceKm: haversineKm(lat, lng, pLat, pLng),
        phone: "",
        hours: "",
        address: f.properties?.street || f.properties?.city || city,
      });
    }
  }

  if (wikiRes.status === "fulfilled" && Array.isArray(wikiRes.value?.query?.geosearch)) {
    for (const w of wikiRes.value.query.geosearch as Array<{
      pageid: number;
      title: string;
      lat: number;
      lon: number;
    }>) {
      pushPlace({
        id: `wiki-${w.pageid}`,
        name: w.title,
        category: "LANDMARK",
        lat: w.lat,
        lng: w.lon,
        distanceKm: haversineKm(lat, lng, w.lat, w.lon),
        phone: "",
        hours: "",
        address: city,
      });
    }
  }

  places.sort((a, b) => a.distanceKm - b.distanceKm);

  const events: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
  if (rssRes.status === "fulfilled" && rssRes.value) {
    const xml = rssRes.value;
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const item of itemMatches.slice(0, 10)) {
      const title = (item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
        item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
        "").trim();
      const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
      const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "Nigeria Events").trim();
      if (title) events.push({ title, link, pubDate, source });
    }
  }

  return NextResponse.json(
    { places: places.slice(0, 50), events },
    { headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300" } }
  );
}
