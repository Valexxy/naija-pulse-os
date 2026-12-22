import { NextResponse } from "next/server";
import { currentHourBucket, makePseudonym } from "@/lib/geohash";
import {
  ensurePresence,
  GRANULARITY_RADIUS_KM,
  membersNear,
  MIN_POPULATION,
  type Granularity,
} from "@/lib/presence-store";

/**
 * GET /api/presence/query?lat=&lng=&granularity=city|district|fine&deviceId=&townLabel=
 *
 * NEVER returns other members' coordinates. Below the min-population
 * threshold it returns a fuzzed level instead of an exact count.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") || "");
  const lng = parseFloat(url.searchParams.get("lng") || "");
  const granularity = (url.searchParams.get("granularity") || "district") as Granularity;
  const deviceId = url.searchParams.get("deviceId");
  const townLabel = url.searchParams.get("townLabel") || "Unknown";

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json({ ok: false, error: "lat/lng required" }, { status: 400 });
  }

  const radiusKm = GRANULARITY_RADIUS_KM[granularity] ?? GRANULARITY_RADIUS_KM.district;
  const minPop = MIN_POPULATION[granularity] ?? MIN_POPULATION.district;

  // Register the querying device itself so it counts in the crowd
  let myAlias: string | undefined;
  if (deviceId) {
    myAlias = makePseudonym(deviceId, currentHourBucket());
    ensurePresence(myAlias, townLabel, lat, lng);
  }

  const near = membersNear(lat, lng, radiusKm, myAlias);
  const total = near.length + (deviceId ? 1 : 0); // include self
  const revealed = total >= minPop;
  const level =
    total === 0 ? "empty" : total < minPop ? "quiet" : total < minPop * 2 ? "a-few" : "busy";

  return NextResponse.json({
    ok: true,
    granularity,
    radiusKm,
    population: revealed ? total : null, // null → UI shows the fuzzed level only
    level,
    minPopulation: minPop,
    // Only aliases + trust — coordinates of others are never exposed
    members: near.slice(0, 12).map((m) => ({
      alias: m.alias,
      townLabel: m.townLabel,
      vouchCount: m.vouchCount,
      trust: m.trust,
    })),
    myAlias: myAlias ?? null,
  });
}
