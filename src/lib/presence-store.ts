/**
 * NaijaPulse — secure in-memory presence + ground-truth store.
 *
 * DESIGN (free stack, no DB, no external APIs):
 *  - Server keeps raw coordinates. Clients NEVER see other users' coordinates.
 *  - Every device is represented by a time-bucketed pseudonym ("nby-xxxx"),
 *    so observers cannot track anyone across hours.
 *  - Proximity is expressed by distance buckets (city ≈ 50km, district ≈ 5km,
 *    fine ≈ 1.5km), and population is fuzzed ("quiet" / "a few" / "busy")
 *    below a threshold.
 *  - Ground-truth claims are confirmed/denied by aliases; each claim's
 *    confidence is computed from confirm vs deny, and repeated voting by the
 *    same alias within an hour is rejected.
 *
 * In-memory by design (demo-grade). Swap the Maps for Redis/Postgres later —
 * the shape of the data is already production-friendly.
 */

import {
  currentHourBucket,
  geohashEncode,
  makePseudonym,
} from "./geohash";

export type Granularity = "city" | "district" | "fine";

/** Search radius in km per granularity. */
export const GRANULARITY_RADIUS_KM: Record<Granularity, number> = {
  city: 50,
  district: 5,
  fine: 1.5,
};

/** Minimum population before we reveal a count. Below it → "quiet". */
export const MIN_POPULATION: Record<Granularity, number> = {
  city: 3,
  district: 5,
  fine: 10,
};

export interface PresenceRecord {
  alias: string;
  cell: string; // coarse geohash region hint (never raw coords)
  townLabel: string;
  vouchCount: number;
  trust: number;
  lastSeenHour: string;
  /** Raw coords — server-only, never serialized to clients. */
  lat: number;
  lng: number;
}

export interface Claim {
  id: string;
  town: string;
  text: string;
  category: "shop-status" | "road" | "price" | "event" | "safety";
  priceNgn?: number;
  firstSeenMinsAgo: number;
  confirmations: number;
  denials: number;
}

export interface ScoredClaim extends Claim {
  confidence: number; // 0..1, confirms / (confirms + denies)
  status: "verified" | "likely" | "disputed" | "unverified";
}

/* ------------------------------------------------------------------ */
/* Presence store                                                      */
/* ------------------------------------------------------------------ */

const presenceMap = new Map<string, PresenceRecord>();

const TOWN_CENTERS: Array<{ name: string; lat: number; lng: number }> = [
  { name: "Onitsha", lat: 6.0661, lng: 7.042 },
  { name: "Lagos", lat: 6.5244, lng: 3.3792 },
  { name: "Kano", lat: 12.0022, lng: 7.5884 },
  { name: "Aba", lat: 5.5899, lng: 7.4078 },
  { name: "Abuja", lat: 9.0627, lng: 7.4894 },
];

/** Deterministic pseudo-random in [0,1) from a string seed. */
function seededRandom(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) % 10000) / 10000;
}

/** Great-circle distance in km. */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Seed a realistic background of anonymous members around each town so the
 * "who's nearby" feature feels alive even with zero real traffic.
 * Runs once per server boot.
 */
export function seedPresence(): void {
  if (presenceMap.size > 0) return;
  const bucket = currentHourBucket();
  for (const town of TOWN_CENTERS) {
    const count = 3 + Math.floor(seededRandom(town.name) * 6); // 3–8
    for (let i = 0; i < count; i++) {
      const seed = `${town.name}-${i}`;
      const jLat = (seededRandom(seed + "-la") - 0.5) * 0.06; // ±~3km
      const jLng = (seededRandom(seed + "-ln") - 0.5) * 0.06;
      const alias = makePseudonym(seed, bucket);
      presenceMap.set(alias, {
        alias,
        cell: geohashEncode(town.lat + jLat, town.lng + jLng, 5),
        townLabel: town.name,
        vouchCount: 1 + Math.floor(seededRandom(seed + "-v") * 9),
        trust: 50 + Math.floor(seededRandom(seed + "-t") * 50),
        lastSeenHour: bucket,
        lat: town.lat + jLat,
        lng: town.lng + jLng,
      });
    }
  }
}

export function ensurePresence(alias: string, townLabel: string, lat: number, lng: number): PresenceRecord {
  seedPresence();
  const bucket = currentHourBucket();
  const existing = presenceMap.get(alias);
  if (existing) {
    existing.lastSeenHour = bucket;
    existing.lat = lat;
    existing.lng = lng;
    existing.cell = geohashEncode(lat, lng, 5);
    return existing;
  }
  const rec: PresenceRecord = {
    alias,
    cell: geohashEncode(lat, lng, 5),
    townLabel,
    vouchCount: 0,
    trust: 50,
    lastSeenHour: bucket,
    lat,
    lng,
  };
  presenceMap.set(alias, rec);
  return rec;
}

/**
 * All anonymous members within `radiusKm` of a point, distance-based.
 * Raw coordinates stay server-side; callers only get aliases + labels.
 */
export function membersNear(
  lat: number,
  lng: number,
  radiusKm: number,
  excludeAlias?: string
): PresenceRecord[] {
  seedPresence();
  const out: PresenceRecord[] = [];
  for (const rec of presenceMap.values()) {
    if (rec.alias === excludeAlias) continue;
    if (haversineKm(lat, lng, rec.lat, rec.lng) <= radiusKm) out.push(rec);
  }
  return out.sort((a, b) => b.trust - a.trust);
}

export function bumpVouch(alias: string): number {
  seedPresence();
  const rec = presenceMap.get(alias);
  if (!rec) return -1;
  rec.vouchCount += 1;
  rec.trust = Math.min(100, rec.trust + 2);
  return rec.vouchCount;
}

/* ------------------------------------------------------------------ */
/* Ground-truth claims                                                  */
/* ------------------------------------------------------------------ */

const claims: Map<string, Claim> = new Map();
const claimVotes: Map<string, Set<string>> = new Map(); // claimId -> aliases that voted

function seedClaims(): void {
  if (claims.size > 0) return;
  const base: Array<Omit<Claim, "confirmations" | "denials">> = [
    { id: "onitsha-market", town: "Onitsha", text: "Onitsha main market is open & busy today", category: "shop-status", firstSeenMinsAgo: 42 },
    { id: "onitsha-flood", town: "Onitsha", text: "River road is flooded near the ferry point", category: "road", firstSeenMinsAgo: 65 },
    { id: "onitsha-yam", town: "Onitsha", text: "Yam price today: ₦8,500 per big bag", category: "price", priceNgn: 8500, firstSeenMinsAgo: 30 },
    { id: "onitsha-ferry", town: "Onitsha", text: "Ferry boats running across the Niger on both lines", category: "event", firstSeenMinsAgo: 90 },
    { id: "lagos-bridge", town: "Lagos", text: "3rd Mainland Bridge is heavy this hour", category: "road", firstSeenMinsAgo: 15 },
    { id: "lagos-suya", town: "Lagos", text: "Suya spots in Mainland now charging ₦500 (up from ₦400)", category: "price", priceNgn: 500, firstSeenMinsAgo: 50 },
    { id: "lagos-ferry", town: "Lagos", text: "Makoko ferry is operating normally", category: "shop-status", firstSeenMinsAgo: 120 },
    { id: "kano-market", town: "Kano", text: "Kurmi Market is crowded today — plan for delays", category: "event", firstSeenMinsAgo: 75 },
    { id: "kano-road", town: "Kano", text: "Zaria Road construction blocking the middle lane", category: "road", firstSeenMinsAgo: 180 },
    { id: "kano-cow", town: "Kano", text: "Cattle prices down ~5% at Abokuta market today", category: "price", firstSeenMinsAgo: 45 },
    { id: "aba-shoes", town: "Aba", text: "Aba shoe industry lines running full — new pairs at trade prices", category: "shop-status", firstSeenMinsAgo: 200 },
    { id: "aba-road", town: "Aba", text: "Umuahia road potholes worse after last night's rain", category: "road", firstSeenMinsAgo: 55 },
    { id: "abuja-street", town: "Abuja", text: "Aminu Kano Street traders open early today", category: "shop-status", firstSeenMinsAgo: 35 },
    { id: "abuja-g5", town: "Abuja", text: "G5 traffic is light this morning", category: "road", firstSeenMinsAgo: 25 },
  ];
  for (const c of base) {
    const r = seededRandom(c.id);
    claims.set(c.id, {
      ...c,
      confirmations: 2 + Math.floor(r * 7),
      denials: r > 0.7 ? 1 + Math.floor(r * 3) : 0,
    });
    claimVotes.set(c.id, new Set());
  }
}

export function scoreClaim(c: Claim): ScoredClaim {
  const total = c.confirmations + c.denials;
  const confidence = total === 0 ? 0.5 : c.confirmations / total;
  return {
    ...c,
    confidence,
    status: total === 0 ? "unverified" : confidence >= 0.75 ? "verified" : confidence >= 0.5 ? "likely" : "disputed",
  };
}

export function getClaims(town?: string): ScoredClaim[] {
  seedClaims();
  let all = [...claims.values()];
  if (town) all = all.filter((c) => c.town.toLowerCase() === town.toLowerCase());
  return all.map(scoreClaim).sort((a, b) => b.confidence - a.confidence);
}

export interface VoteResult {
  ok: boolean;
  claim?: ScoredClaim;
  error?: string;
}

export function voteClaim(claimId: string, alias: string, vote: "confirm" | "deny"): VoteResult {
  seedClaims();
  const claim = claims.get(claimId);
  if (!claim) return { ok: false, error: "Claim not found" };
  const voters = claimVotes.get(claimId)!;
  if (voters.has(alias)) {
    return { ok: false, claim: scoreClaim(claim), error: "Already voted this hour — one voice per hour" };
  }
  voters.add(alias);
  if (vote === "confirm") claim.confirmations += 1;
  else claim.denials += 1;
  return { ok: true, claim: scoreClaim(claim) };
}
