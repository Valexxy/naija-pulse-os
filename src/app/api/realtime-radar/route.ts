import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const lat = parseFloat(req.nextUrl.searchParams.get("lat") || "6.5244");
  const lng = parseFloat(req.nextUrl.searchParams.get("lng") || "3.3792");
  const city = req.nextUrl.searchParams.get("city") || "Lagos";
  const state = req.nextUrl.searchParams.get("state") || city;

  const geoKey = process.env.GEOAPIFY_API_KEY;
  const owmKey = process.env.OPENWEATHER_API_KEY;
  const avKey = process.env.AVIATIONSTACK_API_KEY;

  const [floodRes, usgsRes, wikiGeoRes, skyRes, isoRes, owmRes, avRes] = await Promise.allSettled([
    fetch(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge&forecast_days=3`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${lat}&longitude=${lng}&maxradiuskm=1500&minmagnitude=2.5&limit=5`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=12&format=json`,
      { signal: AbortSignal.timeout(4500), headers: { "User-Agent": "NaijaPulseOS/1.0" }, cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://opensky-network.org/api/states/all?lamin=${lat - 3.5}&lomin=${lng - 3.5}&lamax=${lat + 3.5}&lomax=${lng + 3.5}`,
      { signal: AbortSignal.timeout(5500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    geoKey
      ? fetch(
          `https://api.geoapify.com/v1/isoline?lat=${lat}&lon=${lng}&type=time&mode=drive&range=900&apiKey=${geoKey}`,
          { signal: AbortSignal.timeout(4500), cache: "no-store" }
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    owmKey
      ? fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=metric&appid=${owmKey}`,
          { signal: AbortSignal.timeout(5000), cache: "no-store" }
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    avKey
      ? fetch(
          `http://api.aviationstack.com/v1/flights?access_key=${avKey}&arr_iata=LOS&limit=6`,
          { signal: AbortSignal.timeout(6000), cache: "no-store" }
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);

  const floodDischarge =
    floodRes.status === "fulfilled" && Array.isArray(floodRes.value?.daily?.river_discharge)
      ? (floodRes.value.daily.river_discharge[0] as number | null)
      : null;

  const floodStatus =
    floodDischarge === null
      ? "No sensor data"
      : floodDischarge > 500
      ? "HIGH FLOOD RISK"
      : floodDischarge > 100
      ? "MODERATE RIVER FLOW"
      : "LOW / SAFE RIVER LEVEL";

  const quakes =
    usgsRes.status === "fulfilled" && Array.isArray(usgsRes.value?.features)
      ? (usgsRes.value.features as Array<{
          id: string;
          properties?: { title?: string; mag?: number; url?: string };
        }>)
          .slice(0, 5)
          .map((q) => ({
            id: q.id,
            title: q.properties?.title || "Seismic Event",
            mag: q.properties?.mag ?? 0,
            url: q.properties?.url || "",
          }))
      : [];

  const wikiLocal =
    wikiGeoRes.status === "fulfilled" && Array.isArray(wikiGeoRes.value?.query?.geosearch)
      ? (wikiGeoRes.value.query.geosearch as Array<{
          pageid: number;
          title: string;
          dist: number;
        }>)
          .slice(0, 8)
          .map((a) => ({
            title: a.title,
            distKm: Math.round((a.dist / 1000) * 10) / 10,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(a.title.replace(/ /g, "_"))}`,
          }))
      : [];

  let aircraft =
    skyRes.status === "fulfilled" && Array.isArray(skyRes.value?.states)
      ? (skyRes.value.states as Array<unknown[]>)
          .slice(0, 8)
          .map((s) => ({
            callsign: String(s[1] || "FLIGHT").trim(),
            country: String(s[2] || ""),
            altM: typeof s[7] === "number" ? Math.round(s[7]) : null,
            speedKmh: typeof s[9] === "number" ? Math.round(s[9] * 3.6) : null,
          }))
      : [];

  if (aircraft.length === 0 && avRes.status === "fulfilled" && Array.isArray(avRes.value?.data)) {
    aircraft = (avRes.value.data as Array<{
      flight?: { iata?: string };
      airline?: { name?: string };
      departure?: { iata?: string };
      arrival?: { iata?: string };
      flight_status?: string;
    }>)
      .slice(0, 6)
      .map((f) => ({
        callsign: f.flight?.iata || f.airline?.name || "NG FLIGHT",
        country: `${f.departure?.iata || "?"} → ${f.arrival?.iata || "LOS"} (${f.flight_status || "active"})`,
        altM: null,
        speedKmh: null,
      }));
  }

  const openWeather =
    owmRes.status === "fulfilled" && owmRes.value?.main
      ? {
          tempC: Math.round(owmRes.value.main.temp),
          humidity: owmRes.value.main.humidity,
          desc: owmRes.value.weather?.[0]?.description || "",
        }
      : null;

  const isolineReady =
    isoRes.status === "fulfilled" && Array.isArray(isoRes.value?.features) && isoRes.value.features.length > 0;

  return NextResponse.json(
    {
      city,
      state,
      floodDischarge,
      floodStatus,
      quakes,
      wikiLocal,
      aircraft,
      isolineReady,
      openWeather,
    },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=240" } }
  );
}
