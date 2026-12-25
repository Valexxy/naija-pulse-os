import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SUBMARINE_CABLES = [
  {
    id: "2africa",
    name: "2Africa (Meta/MTN)",
    capacity: "180 Tbps",
    color: "#38bdf8",
    coords: [
      [3.42, 6.42],
      [2.8, 5.2],
      [0.2, 4.9],
      [-4.0, 4.6],
      [-15.5, 11.2],
      [-17.8, 15.2],
      [-9.4, 38.7],
      [-0.5, 50.8],
    ] as Array<[number, number]>,
  },
  {
    id: "equiano",
    name: "Equiano (Google)",
    capacity: "144 Tbps",
    color: "#fbbf24",
    coords: [
      [3.44, 6.41],
      [2.1, 4.8],
      [-2.5, 3.5],
      [-10.2, 5.1],
      [-16.8, 14.5],
      [-14.2, 28.4],
      [-9.14, 38.72],
    ] as Array<[number, number]>,
  },
  {
    id: "mainone",
    name: "MainOne (Equinix)",
    capacity: "10 Tbps",
    color: "#10b981",
    coords: [
      [3.45, 6.43],
      [1.2, 5.4],
      [-0.18, 5.55],
      [-4.02, 5.3],
      [-13.5, 9.2],
      [-9.2, 38.6],
    ] as Array<[number, number]>,
  },
  {
    id: "wacs",
    name: "WACS Fiber",
    capacity: "14.5 Tbps",
    color: "#a78bfa",
    coords: [
      [3.4, 6.42],
      [5.5, 3.8],
      [8.2, 1.2],
      [11.8, -6.5],
      [18.4, -33.9],
    ] as Array<[number, number]>,
  },
  {
    id: "sat3",
    name: "SAT-3 / WASC",
    capacity: "3.2 Tbps",
    color: "#f472b6",
    coords: [
      [3.39, 6.41],
      [0.5, 4.1],
      [-3.8, 2.9],
      [-14.5, 14.2],
      [-9.1, 38.7],
    ] as Array<[number, number]>,
  },
];

const LANDING_STATIONS = [
  { name: "Lagos Lekki / VI Cable Hub", lat: 6.42, lng: 3.43, cables: "2Africa · Equiano · MainOne" },
  { name: "Accra Landing Station", lat: 5.55, lng: -0.18, cables: "MainOne · WACS · 2Africa" },
  { name: "Lisbon Atlantic Gateway", lat: 38.72, lng: -9.14, cables: "Equiano · 2Africa · SAT-3" },
  { name: "Cape Town Terminal", lat: -33.92, lng: 18.42, cables: "WACS · Equiano · 2Africa" },
];

const DEFAULT_TLES = [
  {
    name: "ISS (ZARYA)",
    kind: "SPACE STATION",
    line1: "1 25544U 98067A   26349.50000000  .00016717  00000-0  10270-3 0  9995",
    line2: "2 25544  51.6400 210.4000 0004500  85.2000 274.9000 15.49800000480001",
  },
  {
    name: "STARLINK-NG-1",
    kind: "STARLINK",
    line1: "1 55001U 23001A   26349.50000000  .00004500  00000-0  31000-4 0  9991",
    line2: "2 55001  53.2150  42.1000 0001400  92.0000 268.1000 15.06400000210002",
  },
  {
    name: "STARLINK-NG-2",
    kind: "STARLINK",
    line1: "1 55002U 23001B   26349.50000000  .00004500  00000-0  31000-4 0  9992",
    line2: "2 55002  43.0000 115.6000 0001400  88.0000 180.1000 15.10000000210003",
  },
  {
    name: "NOAA 20 (WEATHER)",
    kind: "WEATHER SAT",
    line1: "1 43013U 17073A   26349.50000000  .00000110  00000-0  52000-4 0  9998",
    line2: "2 43013  98.7400 310.2000 0001200  95.4000  45.2000 14.19500000460004",
  },
];

const CELL_TOWERS_5G = [
  { carrier: "MTN 5G Ultra", band: "3500 MHz", lat: 6.454, lng: 3.428, signal: 96 },
  { carrier: "Airtel 5G", band: "3500 MHz", lat: 6.519, lng: 3.389, signal: 92 },
  { carrier: "MTN 5G Abuja", band: "3500 MHz", lat: 9.068, lng: 7.475, signal: 95 },
  { carrier: "Airtel 4G+/5G Onitsha", band: "2600 MHz", lat: 6.142, lng: 6.785, signal: 89 },
  { carrier: "MTN 5G PH GRA", band: "3500 MHz", lat: 4.824, lng: 7.008, signal: 93 },
  { carrier: "Glo 4G LTE Enugu", band: "1800 MHz", lat: 6.458, lng: 7.528, signal: 87 },
  { carrier: "MTN 5G Kano", band: "3500 MHz", lat: 12.002, lng: 8.545, signal: 91 },
  { carrier: "Airtel 5G Ibadan", band: "3500 MHz", lat: 7.388, lng: 3.896, signal: 90 },
];

const GENZ_VIBE_HOTSPOTS = [
  { name: "Lekki Phase 1 / Admiralty", vibe: "Nightlife · Creator Studios · Rooftops", lat: 6.447, lng: 3.474, heat: 0.96 },
  { name: "Yaba / UNILAG Tech Hub", vibe: "Hackathons · Startups · Campus Energy", lat: 6.516, lng: 3.389, heat: 0.94 },
  { name: "Wuse II / Maitama Abuja", vibe: "Lounges · Afrobeats Pop-Ups · Cafes", lat: 9.077, lng: 7.475, heat: 0.91 },
  { name: "Owerri Rd / Upper Iweka", vibe: "Commerce · Street Pulse · Transit", lat: 6.133, lng: 6.791, heat: 0.89 },
  { name: "New Haven / Independence Layout", vibe: "Enugu Creators · Live Music", lat: 6.458, lng: 7.526, heat: 0.85 },
  { name: "New GRA Port Harcourt", vibe: "Oil-City Nightlife · Fine Dining", lat: 4.824, lng: 7.001, heat: 0.88 },
  { name: "Bodija / UI Ibadan", vibe: "Student Wave · Indie Arts", lat: 7.422, lng: 3.908, heat: 0.84 },
];

export async function GET() {
  const [rainRes, noaaRes, usgsRes, gdeltRes, eonetRes] = await Promise.allSettled([
    fetch("https://api.rainviewer.com/public/weather-maps.json", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch("https://api.gdeltproject.org/api/v2/geo/geo?query=Nigeria%20(traffic%20OR%20road%20OR%20market%20OR%20flood%20OR%20festival)&format=GeoJSON", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=12", {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
  ]);

  let rainTileUrl = "";
  let rainTime = "";
  if (rainRes.status === "fulfilled" && rainRes.value.ok) {
    try {
      const rj = (await rainRes.value.json()) as {
        host?: string;
        radar?: { past?: Array<{ path?: string; time?: number }> };
      };
      const past = rj.radar?.past ?? [];
      const latest = past[past.length - 1];
      if (rj.host && latest?.path) {
        rainTileUrl = `${rj.host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`;
        rainTime = latest.time ? new Date(latest.time * 1000).toISOString().slice(11, 16) + " UTC" : "";
      }
    } catch {}
  }

  let kpIndex = 2.3;
  let solarStatus = "QUIET · GPS STABLE";
  if (noaaRes.status === "fulfilled" && noaaRes.value.ok) {
    try {
      const nj = (await noaaRes.value.json()) as Array<Array<string>>;
      const last = nj[nj.length - 1];
      const val = parseFloat(last?.[1] ?? "2.3");
      if (!Number.isNaN(val)) {
        kpIndex = val;
        solarStatus = val >= 5 ? "GEOMAGNETIC STORM · AURORA" : val >= 4 ? "ACTIVE SOLAR WIND" : "QUIET · GPS STABLE";
      }
    } catch {}
  }

  let quakes: Array<{ id: string; place: string; mag: number; lat: number; lng: number }> = [];
  if (usgsRes.status === "fulfilled" && usgsRes.value.ok) {
    try {
      const uj = (await usgsRes.value.json()) as {
        features?: Array<{
          id: string;
          properties?: { place?: string; mag?: number };
          geometry?: { coordinates?: [number, number, number] };
        }>;
      };
      quakes = (uj.features ?? []).slice(0, 15).map((f) => ({
        id: f.id,
        place: f.properties?.place || "Seismic Event",
        mag: Number((f.properties?.mag ?? 2.5).toFixed(1)),
        lng: f.geometry?.coordinates?.[0] ?? 0,
        lat: f.geometry?.coordinates?.[1] ?? 0,
      }));
    } catch {}
  }

  if (gdeltRes.status === "fulfilled" && gdeltRes.value.ok) {
    try {
      const gj = (await gdeltRes.value.json()) as {
        features?: Array<{
          properties?: { name?: string; count?: number };
          geometry?: { coordinates?: [number, number] };
        }>;
      };
      const ngEvents = (gj.features ?? [])
        .filter((f) => Array.isArray(f.geometry?.coordinates))
        .slice(0, 12)
        .map((f, idx) => ({
          id: `gdelt-ng-${idx}`,
          place: `GDELT Event: ${f.properties?.name || "Nigeria Street Pulse"}`,
          mag: Math.min(6, Math.max(2, Number(f.properties?.count ?? 3))),
          lng: Number(f.geometry!.coordinates![0]),
          lat: Number(f.geometry!.coordinates![1]),
        }));
      quakes = [...ngEvents, ...quakes];
    } catch {}
  }

  if (eonetRes.status === "fulfilled" && eonetRes.value.ok) {
    try {
      const ej = (await eonetRes.value.json()) as {
        events?: Array<{
          id?: string;
          title?: string;
          geometry?: Array<{ coordinates?: [number, number] }>;
        }>;
      };
      const eonetItems = (ej.events ?? [])
        .filter((e) => Array.isArray(e.geometry?.[0]?.coordinates))
        .slice(0, 8)
        .map((e, idx) => ({
          id: `eonet-${e.id ?? idx}`,
          place: `NASA EONET: ${e.title || "Natural Event"}`,
          mag: 3.5,
          lng: Number(e.geometry![0].coordinates![0]),
          lat: Number(e.geometry![0].coordinates![1]),
        }));
      quakes = [...quakes, ...eonetItems];
    } catch {}
  }

  const wildfires = [
    { name: "Benue Savanna Thermal", lat: 7.73, lng: 8.53, intensity: "Moderate" },
    { name: "Niger Basin Flare/Thermal", lat: 9.61, lng: 6.55, intensity: "Low" },
    { name: "Delta Gas Flare Cluster", lat: 5.48, lng: 5.95, intensity: "High" },
  ];

  return NextResponse.json(
    {
      rainTileUrl,
      rainTime,
      cables: SUBMARINE_CABLES,
      landingStations: LANDING_STATIONS,
      tles: DEFAULT_TLES,
      kpIndex,
      solarStatus,
      quakes,
      wildfires,
      cellTowers: CELL_TOWERS_5G,
      vibeHotspots: GENZ_VIBE_HOTSPOTS,
      updatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=360" } }
  );
}
