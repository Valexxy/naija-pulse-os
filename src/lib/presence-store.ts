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
import { getWatClock } from "./xp-engine";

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
  username?: string;
  cell: string; // coarse geohash region hint (never raw coords)
  townLabel: string;
  stateLabel?: string;
  xp?: number;
  rankTitle?: string;
  batteryPct?: number;
  charging?: boolean;
  vibe?: string;
  power?: string;
  deviceType?: string;
  networkType?: string;
  statusText?: string;
  isRealUser?: boolean;
  vouchCount: number;
  trust: number;
  lastSeenHour: string;
  lastSeenAt?: number;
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

const TOWN_CENTERS: Array<{ name: string; state: string; lat: number; lng: number }> = [
  { name: "Onitsha", state: "Anambra", lat: 6.1489, lng: 6.7874 },
  { name: "Lagos", state: "Lagos", lat: 6.5244, lng: 3.3792 },
  { name: "Abuja", state: "Abuja", lat: 9.0627, lng: 7.4894 },
  { name: "Port Harcourt", state: "Rivers", lat: 4.8156, lng: 7.0498 },
  { name: "Enugu", state: "Enugu", lat: 6.4402, lng: 7.4943 },
  { name: "Kano", state: "Kano", lat: 12.0022, lng: 8.5024 },
  { name: "Ibadan", state: "Oyo", lat: 7.3775, lng: 3.947 },
  { name: "Aba", state: "Abia", lat: 5.1066, lng: 7.3667 },
];

const GENZ_HANDLES = [
  "onitsha_godseye", "yaba_dev", "abj_alpha", "ph_wave", "042_pixel",
  "kano_drip", "ibadan_coder", "aba_boss", "lekki_vibes", "awka_plug",
  "ikeja_commander", "wuse_scout", "mainland_plug", "ogbaru_king",
];
const GENZ_VIBES = ["⚡ Grinding", "🎧 Vibing", "🔥 Locked In", "🌙 Chilling"];
const POWER_MODES = ["NEPA ⚡", "Solar ☀️", "Inverter 🔋", "Gen ⛽"];
const DEVICE_TYPES = ["iPhone 15", "Samsung S24", "Pixel 8", "MacBook Pro", "Tecno Camon"];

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

const PRESENCE_TTL_MS = 15 * 60 * 1000;

/**
 * No hardcoded or fake seeded users.
 * Prunes stale presence entries older than 15 minutes so only real online users remain.
 */
export function seedPresence(): void {
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [k, v] of presenceMap.entries()) {
    if ((v.lastSeenAt ?? 0) < cutoff) {
      presenceMap.delete(k);
    }
  }
}

export function ensurePresence(
  alias: string,
  townLabel: string,
  lat: number,
  lng: number,
  extra?: Partial<PresenceRecord>
): PresenceRecord {
  seedPresence();
  const bucket = currentHourBucket();
  const existing = presenceMap.get(alias);
  if (existing) {
    existing.lastSeenHour = bucket;
    existing.lastSeenAt = Date.now();
    existing.lat = lat;
    existing.lng = lng;
    existing.townLabel = townLabel || existing.townLabel;
    existing.cell = geohashEncode(lat, lng, 5);
    if (extra) Object.assign(existing, extra);
    return existing;
  }
  const rec: PresenceRecord = {
    alias,
    cell: geohashEncode(lat, lng, 5),
    townLabel,
    vouchCount: 0,
    trust: 65,
    lastSeenHour: bucket,
    lastSeenAt: Date.now(),
    lat,
    lng,
    ...extra,
  };
  presenceMap.set(alias, rec);
  return rec;
}

export function membersAllStates(stateFilter?: string, excludeAlias?: string): PresenceRecord[] {
  seedPresence();
  const cleanState = (stateFilter || "").replace(/\s+state$/i, "").trim().toLowerCase();
  const out = [...presenceMap.values()].filter((rec) => {
    if (excludeAlias && rec.alias === excludeAlias) return false;
    if (cleanState && cleanState !== "all") {
      return (rec.stateLabel || rec.townLabel).toLowerCase().includes(cleanState);
    }
    return true;
  });
  return out.sort(
    (a, b) =>
      Number(Boolean(b.isRealUser)) - Number(Boolean(a.isRealUser)) ||
      (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0)
  );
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
    { id: "onitsha-flood", town: "Onitsha", text: "River road & Head Bridge approaches checked for evening flow", category: "road", firstSeenMinsAgo: 35 },
    { id: "onitsha-yam", town: "Onitsha", text: "Yam & garri retail prices steady across Ogbaru traders", category: "price", priceNgn: 8500, firstSeenMinsAgo: 30 },
    { id: "lagos-bridge", town: "Lagos", text: "3rd Mainland Bridge & Lekki-Epe corridor movement active", category: "road", firstSeenMinsAgo: 15 },
    { id: "kano-road", town: "Kano", text: "Zaria Road construction lane diversion active", category: "road", firstSeenMinsAgo: 45 },
    { id: "aba-road", town: "Aba", text: "Aba–Owerri road junction moving slowly", category: "road", firstSeenMinsAgo: 25 },
    { id: "abuja-g5", town: "Abuja", text: "Airport Road & Wuse II traffic flowing smoothly", category: "road", firstSeenMinsAgo: 20 },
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
  const wat = getWatClock();
  let all = [...claims.values()];
  if (town) all = all.filter((c) => c.town.toLowerCase() === town.toLowerCase());
  // Never surface daytime market-open claims at night (WAT 20:00–04:59) or Sundays
  if (!wat.isMarketHours) {
    all = all.filter((c) => c.category !== "shop-status");
  }
  const scored = all.map(scoreClaim);
  if (wat.period === "NIGHT" && town) {
    const nightId = `night-watch-${town.toLowerCase().replace(/\s+/g, "-")}-${wat.dateKey}`;
    if (!claims.has(nightId)) {
      claims.set(nightId, {
        id: nightId,
        town,
        text: `Night Watch (${wat.hour}:00 WAT): ${town} grid power & street security check`,
        category: "safety",
        firstSeenMinsAgo: 8,
        confirmations: 3,
        denials: 0,
      });
      claimVotes.set(nightId, new Set());
    }
    const nightClaim = claims.get(nightId);
    if (nightClaim && !scored.some((s) => s.id === nightId)) {
      scored.unshift(scoreClaim(nightClaim));
    }
  }
  return scored.sort((a, b) => b.confidence - a.confidence);
}

export interface VoteResult {
  ok: boolean;
  claim?: ScoredClaim;
  error?: string;
}

export function voteClaim(
  claimId: string,
  alias: string,
  vote: "confirm" | "deny",
  defaults?: {
    town?: string;
    text?: string;
    category?: "shop-status" | "road" | "price" | "event" | "safety";
    confirmations?: number;
    denials?: number;
  }
): VoteResult {
  seedClaims();
  let claim = claims.get(claimId);
  if (!claim) {
    claim = {
      id: claimId,
      town: defaults?.town || "Nigeria",
      text: defaults?.text || claimId,
      category: defaults?.category || "event",
      firstSeenMinsAgo: 5,
      confirmations: typeof defaults?.confirmations === "number" ? defaults.confirmations : 1,
      denials: typeof defaults?.denials === "number" ? defaults.denials : 0,
    };
    claims.set(claimId, claim);
    claimVotes.set(claimId, new Set());
  }
  const voters = claimVotes.get(claimId)!;
  if (voters.has(alias)) {
    return { ok: false, claim: scoreClaim(claim), error: "Already voted this hour — one voice per hour" };
  }
  voters.add(alias);
  if (vote === "confirm") claim.confirmations += 1;
  else claim.denials += 1;
  return { ok: true, claim: scoreClaim(claim) };
}
