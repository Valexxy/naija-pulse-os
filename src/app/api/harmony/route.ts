import { NextRequest, NextResponse } from "next/server";
import { getCityCulturalContext } from "@/lib/cultural-harmony-engine";

export const dynamic = "force-dynamic";

interface WorshipPlace {
  name: string;
  religion: "muslim" | "christian" | "other";
  denomination?: string;
  distKm: number;
  lat: number;
  lng: number;
}

const worshipGridCache = new Map<string, { data: WorshipPlace[]; expiresAt: number }>();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function classifyReligion(tags: Record<string, string>): WorshipPlace["religion"] {
  const rel = (tags.religion || "").toLowerCase();
  const name = (tags.name || "").toLowerCase();
  if (rel.includes("muslim") || rel.includes("islam") || /\b(mosque|masjid|central mosque|jumat|jumu)\b/i.test(name)) {
    return "muslim";
  }
  if (
    rel.includes("christian") ||
    /\b(church|cathedral|chapel|parish|baptist|anglican|catholic|redeemed|rccg|winners|living faith|mountain of fire|methodist|ecwa|cocin|assemblies|christ|gospel)\b/i.test(
      name
    )
  ) {
    return "christian";
  }
  return "other";
}

async function fetchNearbyWorship(lat: number, lng: number): Promise<WorshipPlace[]> {
  const gridKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = worshipGridCache.get(gridKey);
  if (hit && Date.now() < hit.expiresAt) return hit.data;

  const q = `[out:json][timeout:7];(node["amenity"="place_of_worship"](around:6000,${lat},${lng});way["amenity"="place_of_worship"](around:6000,${lat},${lng}););out center 35;`;
  const mirrors = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  for (const url of mirrors) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(q)}`,
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      const out: WorshipPlace[] = [];
      const seen = new Set<string>();
      for (const el of json.elements || []) {
        const pLat = el.lat ?? el.center?.lat;
        const pLng = el.lon ?? el.center?.lon;
        if (!pLat || !pLng) continue;
        const tags = el.tags || {};
        const name = (tags.name || "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          name,
          religion: classifyReligion(tags),
          denomination: tags.denomination,
          distKm: Math.round(haversineKm(lat, lng, pLat, pLng) * 10) / 10,
          lat: pLat,
          lng: pLng,
        });
      }
      out.sort((a, b) => a.distKm - b.distKm);
      if (out.length > 0) {
        worshipGridCache.set(gridKey, { data: out, expiresAt: Date.now() + 12 * 3600_000 });
        return out;
      }
    } catch {}
  }

  return [];
}

/**
 * GET /api/harmony?lat=...&lng=...&state=...&town=...
 * Inclusive Cultural & Faith Harmony API:
 * - Regional heritage & neighborly greetings (NW/NE/NC/SW/SE/SS)
 * - Aladhan real-time local Prayer Times & Hijri Date for exact (lat, lng)
 * - Nager.Date Nigerian Public Holidays + Islamic lunar milestones
 * - Nearest Mosques, Churches & Community spaces around (lat, lng)
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "9.0765");
  const lng = parseFloat(searchParams.get("lng") || "7.3986");
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const town = (searchParams.get("town") || state).trim();

  const cityContext = getCityCulturalContext(state, town);
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  const [aladhanRes, holRes, worshipPlaces] = await Promise.all([
    fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=2`, {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 3600 },
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch(`https://date.nager.at/api/v3/PublicHolidays/${now.getUTCFullYear()}/NG`, {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 86400 },
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetchNearbyWorship(lat, lng),
  ]);

  const timings = aladhanRes?.data?.timings ?? null;
  const hijri = aladhanRes?.data?.date?.hijri ?? null;
  const hijriDate = hijri
    ? `${hijri.day} ${hijri.month?.en || ""} ${hijri.year} AH`
    : null;

  const upcomingHolidays: Array<{ date: string; name: string; tradition: "CIVIC" | "CHRISTIAN" | "MUSLIM" }> = [];
  if (Array.isArray(holRes)) {
    for (const h of holRes as Array<{ date?: string; name?: string }>) {
      if (!h.date || !h.name || h.date < todayIso) continue;
      const tradition = /christmas|easter|good friday/i.test(h.name) ? "CHRISTIAN" : "CIVIC";
      upcomingHolidays.push({ date: h.date, name: h.name, tradition });
    }
  }

  // Supplement Hijri seasonal awareness so Muslim milestones are always represented
  if (hijri?.month?.number === 9) {
    upcomingHolidays.unshift({ date: todayIso, name: "Ramadan (Fasting Month)", tradition: "MUSLIM" });
  } else if (hijri?.month?.number === 10 && Number(hijri.day) <= 3) {
    upcomingHolidays.unshift({ date: todayIso, name: "Eid al-Fitr", tradition: "MUSLIM" });
  } else if (hijri?.month?.number === 12 && Number(hijri.day) <= 13) {
    upcomingHolidays.unshift({ date: todayIso, name: "Eid al-Adha / Dhul-Hijjah", tradition: "MUSLIM" });
  }

  const mosques = worshipPlaces.filter((w) => w.religion === "muslim").slice(0, 5);
  const churches = worshipPlaces.filter((w) => w.religion === "christian").slice(0, 5);
  const other = worshipPlaces.filter((w) => w.religion === "other").slice(0, 4);

  return NextResponse.json({
    ok: true,
    cityContext,
    hijriDate,
    prayerTimings: timings
      ? {
          Fajr: timings.Fajr,
          Dhuhr: timings.Dhuhr,
          Asr: timings.Asr,
          Maghrib: timings.Maghrib,
          Isha: timings.Isha,
        }
      : null,
    upcomingHolidays: upcomingHolidays.slice(0, 4),
    nearbyWorship: { mosques, churches, other },
    generatedAt: now.toISOString(),
  });
}
