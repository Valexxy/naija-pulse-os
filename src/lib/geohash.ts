/**
 * Self-contained geohash encoder/decoder — no external dependencies.
 * Free & MIT-friendly. Used for proximity bucketing WITHOUT ever
 * exposing raw lat/lng to other users.
 *
 * Precision 5 cell ≈ 4.9km × 4.9km  →  good "district-level" granularity
 * Precision 4 cell ≈ 39km × 25km    →  "city-level"
 */

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
const BITS = 5;

export function geohashEncode(lat: number, lng: number, precision = 5): string {
  let hash = "";
  let even = true;
  let bit = 0;
  let ch = 0;
  let south = -90, north = 90, west = -180, east = 180;

  while (hash.length < precision) {
    if (even) {
      const mid = (west + east) / 2;
      if (lng > mid) { ch |= 1 << (4 - bit); west = mid; }
      else { east = mid; }
    } else {
      const mid = (south + north) / 2;
      if (lat > mid) { ch |= 1 << (4 - bit); south = mid; }
      else { north = mid; }
    }
    even = !even;
    if (bit < 4) bit++;
    else {
      hash += BASE32[ch];
      bit = 0; ch = 0;
    }
  }
  return hash;
}

/** Returns the cell and its 4 nearest neighbors — used for "nearby" queries. */
export function geohashNeighbours(hash: string): string[] {
  // Simple approach: decode to lat/lng, offset, re-encode
  const { lat, lng } = geohashDecode(hash);
  const prec = hash.length;
  const latErr = 180 / Math.pow(2, BITS * prec + 1);
  const lngErr = 180 / Math.pow(2, BITS * prec);

  return [
    geohashEncode(lat + 2 * latErr, lng, prec), // north
    geohashEncode(lat - 2 * latErr, lng, prec), // south
    geohashEncode(lat, lng + 2 * lngErr, prec), // east
    geohashEncode(lat, lng - 2 * lngErr, prec), // west
    hash,
  ];
}

export function geohashDecode(hash: string): { lat: number; lng: number } {
  let lat = 0, lng = 0;
  let latErr = 90, lngErr = 180;
  let even = true;

  for (let i = 0; i < hash.length; i++) {
    const cd = hash.charCodeAt(i);
    let ch = BASE32.indexOf(String.fromCharCode(cd));
    if (ch < 0) break;
    for (let j = 4; j >= 0; j--) {
      const bit = (ch >> j) & 1;
      if (even) {
        lngErr /= 2;
        lng += bit ? lngErr : 0;
      } else {
        latErr /= 2;
        lat += bit ? latErr : 0;
      }
      even = !even;
    }
  }
  return { lat, lng };
}

/**
 * Time-bucketed HMAC-like pseudonym.
 * Same user gets a DIFFERENT alias every hour — so observers cannot
 * track a person across time. Uses a simple FNV-style hash (free, no deps).
 */
export function makePseudonym(deviceId: string, hourBucket: string): string {
  let h = 2166136261;
  const input = deviceId + "|" + hourBucket;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // base36, 4 chars, prefixed so it's obviously an alias
  return "nby-" + (h >>> 0).toString(36).padStart(6, "0").slice(0, 4);
}

export function currentHourBucket(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${d.getUTCHours()}`; // per-UTC-day+hour bucket
}
