import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.5244");
  const lng = parseFloat(searchParams.get("lng") ?? "3.3792");

  const [elevRes, floodRes, issRes, kpRes] = await Promise.allSettled([
    fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`, {
      signal: AbortSignal.timeout(4000),
    }),
    fetch(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge&forecast_days=3`,
      { signal: AbortSignal.timeout(4000) }
    ),
    fetch("https://api.wheretheiss.at/v1/satellites/25544", {
      signal: AbortSignal.timeout(4000),
    }),
    fetch("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json", {
      signal: AbortSignal.timeout(4000),
    }),
  ]);

  let elevationM: number | null = null;
  if (elevRes.status === "fulfilled" && elevRes.value.ok) {
    try {
      const ej = (await elevRes.value.json()) as { elevation?: number[] };
      elevationM = ej.elevation?.[0] ?? null;
    } catch {}
  }

  let riverDischargeM3s: number | null = null;
  if (floodRes.status === "fulfilled" && floodRes.value.ok) {
    try {
      const fj = (await floodRes.value.json()) as { daily?: { river_discharge?: number[] } };
      riverDischargeM3s = fj.daily?.river_discharge?.[0] ?? null;
    } catch {}
  }

  let iss: { lat: number; lng: number; altitudeKm: number; velocityKmh: number } | null = null;
  if (issRes.status === "fulfilled" && issRes.value.ok) {
    try {
      const ij = (await issRes.value.json()) as {
        latitude?: number;
        longitude?: number;
        altitude?: number;
        velocity?: number;
      };
      if (ij.latitude !== undefined && ij.longitude !== undefined) {
        iss = {
          lat: Number(ij.latitude.toFixed(2)),
          lng: Number(ij.longitude.toFixed(2)),
          altitudeKm: Math.round(ij.altitude ?? 420),
          velocityKmh: Math.round(ij.velocity ?? 27600),
        };
      }
    } catch {}
  }

  let kpIndex: string | null = null;
  if (kpRes.status === "fulfilled" && kpRes.value.ok) {
    try {
      const kj = (await kpRes.value.json()) as string[][];
      const last = kj[kj.length - 1];
      if (last && last[1]) kpIndex = last[1];
    } catch {}
  }

  return NextResponse.json({
    elevationM,
    riverDischargeM3s,
    iss,
    kpIndex,
  });
}
