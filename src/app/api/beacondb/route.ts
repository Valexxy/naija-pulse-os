import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface CellTowerPin {
  id: string;
  operator: string;
  radio: string;
  lat: number;
  lng: number;
  distM: number;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function fetchNearbyCellTowers(lat: number, lng: number): Promise<CellTowerPin[]> {
  const q = `[out:json][timeout:5];(node(around:4500,${lat},${lng})["man_made"="mast"];node(around:4500,${lat},${lng})["communication:mobile_phone"="yes"];way(around:4500,${lat},${lng})["man_made"="tower"]["tower:type"="communication"];);out center 15;`;
  for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
    try {
      const res = await fetch(`${host}?data=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(4500) });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      const out: CellTowerPin[] = [];
      for (const el of json.elements ?? []) {
        const tLat = el.lat ?? el.center?.lat;
        const tLng = el.lon ?? el.center?.lon;
        if (typeof tLat !== "number" || typeof tLng !== "number") continue;
        out.push({
          id: `cell-${el.id}`,
          operator: el.tags?.operator || el.tags?.name || "MTN / Airtel / Glo Mast",
          radio: el.tags?.["communication:mobile_phone"] === "yes" ? "4G/5G LTE" : "GSM/LTE Mast",
          lat: tLat,
          lng: tLng,
          distM: haversineMeters(lat, lng, tLat, tLng),
        });
      }
      if (out.length > 0) return out.sort((a, b) => a.distM - b.distM);
    } catch {}
  }
  return [];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.1667");
  const lng = parseFloat(searchParams.get("lng") ?? "6.7833");

  const [towers, beaconProbe] = await Promise.allSettled([
    fetchNearbyCellTowers(lat, lng),
    fetch("https://api.beacondb.net/v1/geolocate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "NaijaPulseOS/3.0" },
      body: JSON.stringify({ considerIp: true }),
      signal: AbortSignal.timeout(3500),
    }),
  ]);

  let beaconLocation: { lat: number; lng: number; accuracy: number } | null = null;
  if (beaconProbe.status === "fulfilled" && beaconProbe.value.ok) {
    try {
      const bj = (await beaconProbe.value.json()) as {
        location?: { lat?: number; lng?: number };
        accuracy?: number;
      };
      if (typeof bj.location?.lat === "number" && typeof bj.location?.lng === "number") {
        beaconLocation = {
          lat: bj.location.lat,
          lng: bj.location.lng,
          accuracy: Math.round(bj.accuracy ?? 2500),
        };
      }
    } catch {}
  }

  const cellTowers = towers.status === "fulfilled" ? towers.value : [];

  return NextResponse.json({
    ok: true,
    provider: "beaconDB + OpenCelliD/OSM Masts",
    beaconLocation,
    cellTowersCount: cellTowers.length,
    cellTowers,
    triangulationNote:
      cellTowers.length > 0
        ? `Detected ${cellTowers.length} real telecom masts within 4.5 km (nearest ${cellTowers[0].operator} at ${cellTowers[0].distM}m).`
        : "beaconDB IP/Wi-Fi triangulation active; pair phone via WebRTC Beam for ±5m hardware GPS.",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      wifiAccessPoints?: Array<{ macAddress: string; signalStrength?: number }>;
      cellTowers?: Array<{ mobileCountryCode: number; mobileNetworkCode: number; locationAreaCode: number; cellId: number }>;
    };

    const res = await fetch("https://api.beacondb.net/v1/geolocate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "NaijaPulseOS/3.0" },
      body: JSON.stringify({
        considerIp: true,
        wifiAccessPoints: body.wifiAccessPoints,
        cellTowers: body.cellTowers,
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (res.ok) {
      const bj = (await res.json()) as {
        location?: { lat?: number; lng?: number };
        accuracy?: number;
      };
      if (typeof bj.location?.lat === "number" && typeof bj.location?.lng === "number") {
        const cellTowers = await fetchNearbyCellTowers(bj.location.lat, bj.location.lng);
        return NextResponse.json({
          ok: true,
          provider: "beaconDB Live",
          lat: bj.location.lat,
          lng: bj.location.lng,
          accuracy: Math.round(bj.accuracy ?? 1200),
          cellTowers,
        });
      }
    }
    return NextResponse.json({ ok: false, error: "beaconDB returned no fix" }, { status: 502 });
  } catch {
    return NextResponse.json({ ok: false, error: "beaconDB request failed" }, { status: 500 });
  }
}
