import { NextResponse } from "next/server";
import { currentHourBucket, makePseudonym } from "@/lib/geohash";
import {
  ensurePresence,
  GRANULARITY_RADIUS_KM,
  membersAllStates,
  membersNear,
  MIN_POPULATION,
  type Granularity,
  type PresenceRecord,
} from "@/lib/presence-store";

function serializeMember(m: PresenceRecord) {
  return {
    alias: m.alias,
    username: m.username ?? null,
    townLabel: m.townLabel,
    stateLabel: m.stateLabel ?? m.townLabel,
    xp: m.xp ?? 65,
    rankTitle: m.rankTitle ?? "STREET SCOUT",
    batteryPct: m.batteryPct ?? null,
    charging: Boolean(m.charging),
    vibe: m.vibe ?? "⚡ Grinding",
    power: m.power ?? "NEPA ⚡",
    deviceType: m.deviceType ?? "Mobile",
    networkType: m.networkType ?? "4G",
    statusText: m.statusText ?? null,
    isRealUser: Boolean(m.isRealUser),
    vouchCount: m.vouchCount,
    trust: m.trust,
  };
}

/**
 * GET /api/presence/query?lat=&lng=&granularity=city|district|fine&scope=local|all&state=&deviceId=&townLabel=
 * Supports both coordinate-local presence AND cross-state All-Nigeria presence.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = parseFloat(url.searchParams.get("lat") || "6.5244");
  const lng = parseFloat(url.searchParams.get("lng") || "3.3792");
  const granularity = (url.searchParams.get("granularity") || "district") as Granularity;
  const scope = (url.searchParams.get("scope") || "local").toLowerCase();
  const stateFilter = url.searchParams.get("state") || "";
  const deviceId = url.searchParams.get("deviceId");
  const townLabel = url.searchParams.get("townLabel") || "Nigeria";

  const radiusKm = GRANULARITY_RADIUS_KM[granularity] ?? GRANULARITY_RADIUS_KM.district;
  const minPop = MIN_POPULATION[granularity] ?? MIN_POPULATION.district;

  let myAlias: string | undefined;
  if (deviceId) {
    myAlias = makePseudonym(deviceId, currentHourBucket());
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      ensurePresence(myAlias, townLabel, lat, lng, { stateLabel: stateFilter || townLabel });
    }
  }

  const allNigeria = membersAllStates(undefined, myAlias);
  const statesOnline = Array.from(
    new Set(allNigeria.map((m) => m.stateLabel || m.townLabel).filter(Boolean))
  );

  const list =
    scope === "all" || scope === "state"
      ? membersAllStates(scope === "state" ? stateFilter || townLabel : stateFilter, myAlias)
      : membersNear(
          Number.isNaN(lat) ? 6.5244 : lat,
          Number.isNaN(lng) ? 3.3792 : lng,
          radiusKm,
          myAlias
        );

  const total = list.length + (deviceId ? 1 : 0);
  const revealed = true;
  const level =
    total === 0 ? "empty" : total < minPop ? "quiet" : total < minPop * 2 ? "a-few" : "busy";

  return NextResponse.json({
    ok: true,
    scope,
    granularity,
    radiusKm,
    population: revealed ? total : null,
    totalCrossState: allNigeria.length + (deviceId ? 1 : 0),
    statesOnline,
    level,
    minPopulation: minPop,
    members: list.slice(0, 24).map(serializeMember),
    myAlias: myAlias ?? null,
  });
}
