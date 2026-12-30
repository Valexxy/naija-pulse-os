import { Coordinates, CalculationMethod, PrayerTimes } from "adhan";
import { Engine } from "json-rules-engine";
import { create, insertMultiple, search } from "@orama/orama";

export interface DailyLifeFacts {
  lat: number;
  lng: number;
  state: string;
  town: string;
  tempC: number | null;
  aqi: number | null;
  rainMm?: number;
  usdNgn?: number | null;
  hourWat: number;
  bankGovLabel?: string;
  flightRisk?: string;
  nearestAirportCode?: string;
}

export interface DailyLifeInsight {
  id: string;
  domain: "POWER" | "HEALTH" | "TRANSIT" | "FINANCE" | "FAITH" | "MARKET";
  icon: string;
  title: string;
  summary: string;
  actionLabel: string;
  selector: string;
  priority: number;
}

const IGBO_MARKET_DAYS = ["Eke", "Orie", "Afọ", "Nkwọ"] as const;
const YORUBA_MARKET_DAYS = ["Ọjọ́ Awo", "Ọjọ́ Ògún", "Ọjọ́ Jàkúta", "Ọjọ́ Ọbàtálá"] as const;
const EDO_CREEK_MARKET_DAYS = ["Eken", "Orie", "Aho", "Okuo"] as const;
const MIDDLE_BELT_MARKET_DAYS = ["Confluence Market", "Nupe-Ede Market", "Benue-Orie Market", "Plateau-Kasuwa", "Kogi-Lokoja Market"] as const;
const HAUSA_WEEKLY_MARKETS = [
  "Kasuwar Lahadi",
  "Kasuwar Litinin",
  "Kasuwar Talata",
  "Kasuwar Laraba",
  "Kasuwar Alhamis",
  "Juma'a Kasuwa",
  "Kasuwar Asabar",
] as const;

/**
 * Region-accurate traditional market cycle across all 6 Nigerian geopolitical zones.
 */
export function getRegionalMarketDay(stateRaw = "", date = new Date()): {
  label: string;
  zoneName: string;
} {
  const s = stateRaw.toLowerCase();
  const watMs = date.getTime() + 3_600_000;
  const dayNumber = Math.floor(watMs / 86_400_000);
  const refDay = Math.floor((Date.UTC(2026, 11, 29) + 3_600_000) / 86_400_000);
  const diff4 = ((dayNumber - refDay) % 4 + 4) % 4;
  const idx4 = (3 + diff4) % 4;

  if (/anambra|enugu|imo|abia|ebonyi/.test(s)) {
    return { label: `${IGBO_MARKET_DAYS[idx4]} Market Day`, zoneName: "South-East Igbo Cycle" };
  }
  if (/lagos|ogun|oyo|osun|ondo|ekiti/.test(s)) {
    return { label: `${YORUBA_MARKET_DAYS[idx4]} Market Day`, zoneName: "South-West Yoruba Cycle" };
  }
  if (/rivers|edo|delta|cross river|akwa ibom|bayelsa/.test(s)) {
    return { label: `${EDO_CREEK_MARKET_DAYS[idx4]} Market Day`, zoneName: "South-South & Creek Cycle" };
  }
  if (/kano|kaduna|katsina|sokoto|kebbi|zamfara|jigawa|borno|yobe|adamawa|bauchi|gombe|taraba/.test(s)) {
    const watDate = new Date(watMs);
    const wd = watDate.getUTCDay();
    return { label: HAUSA_WEEKLY_MARKETS[wd], zoneName: "Arewa / Sahelian Kasuwa Cycle" };
  }
  if (/abuja|fct|niger|kwara|kogi|benue|nasarawa|plateau/.test(s)) {
    const idx5 = ((dayNumber - refDay) % 5 + 5) % 5;
    return { label: MIDDLE_BELT_MARKET_DAYS[idx5], zoneName: "North-Central Confluence Cycle" };
  }
  const watDate = new Date(watMs);
  return { label: HAUSA_WEEKLY_MARKETS[watDate.getUTCDay()], zoneName: "Nigerian Regional Market" };
}

/**
 * Legacy helper kept for compatibility — delegates to region-aware cycle.
 */
export function getTraditionalMarketDay(date = new Date(), state = ""): string {
  return getRegionalMarketDay(state, date).label;
}

/**
 * Offline Islamic prayer schedule computed via `adhan` for any Nigerian coordinate.
 */
export function getNextPrayerInsight(lat: number, lng: number, now = new Date()): {
  nextName: string;
  nextTimeWat: string;
} {
  try {
    const coords = new Coordinates(lat || 9.0765, lng || 7.3986);
    const params = CalculationMethod.MuslimWorldLeague();
    const prayers = new PrayerTimes(coords, now, params);
    const list: Array<{ name: string; at: Date }> = [
      { name: "Fajr", at: prayers.fajr },
      { name: "Dhuhr", at: prayers.dhuhr },
      { name: "Asr", at: prayers.asr },
      { name: "Maghrib", at: prayers.maghrib },
      { name: "Isha", at: prayers.isha },
    ];
    const upcoming = list.find((p) => p.at.getTime() > now.getTime()) ?? {
      name: "Fajr (Tomorrow)",
      at: new Date(prayers.fajr.getTime() + 86_400_000),
    };
    const nextTimeWat = upcoming.at.toLocaleTimeString("en-NG", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      minute: "2-digit",
    });
    return { nextName: upcoming.name, nextTimeWat };
  } catch {
    return { nextName: "Dhuhr", nextTimeWat: "12:45 PM" };
  }
}

/**
 * Evaluates all 6 Nigerian daily-life domains using `json-rules-engine`
 * and returns the top prioritized, location-aware recommendations.
 */
export async function evaluateNigerianDailyIntelligence(
  facts: DailyLifeFacts
): Promise<DailyLifeInsight[]> {
  const engine = new Engine();

  engine.addRule({
    conditions: {
      all: [
        { fact: "aqi", operator: "notEqual", value: null },
        { fact: "aqi", operator: "greaterThanInclusive", value: 120 },
      ],
    },
    event: {
      type: "HEALTH_AQI",
      params: {
        id: "health-aqi",
        domain: "HEALTH",
        icon: "😷",
        title: "Harmattan / Air Quality Alert",
        summary: `AQI is ${facts.aqi} in ${facts.town}. Wear a mask on dusty roads, stay hydrated & keep asthma inhalers handy.`,
        actionLabel: "Check Health & Local",
        selector: "#sec-local",
        priority: 95,
      },
    },
  });

  engine.addRule({
    conditions: {
      all: [
        { fact: "hourWat", operator: "greaterThanInclusive", value: 10 },
        { fact: "hourWat", operator: "lessThanInclusive", value: 15 },
      ],
    },
    event: {
      type: "SOLAR_PEAK",
      params: {
        id: "power-solar",
        domain: "POWER",
        icon: "⚡",
        title: "Peak Solar & Inverter Window",
        summary: `Prime sunlight hours in ${facts.town} — best time to charge power banks, POS terminals & solar inverters before evening.`,
        actionLabel: "LGA Power & Solar",
        selector: "#sec-local",
        priority: 85,
      },
    },
  });

  engine.addRule({
    conditions: {
      any: [
        {
          all: [
            { fact: "hourWat", operator: "greaterThanInclusive", value: 6 },
            { fact: "hourWat", operator: "lessThanInclusive", value: 9 },
          ],
        },
        {
          all: [
            { fact: "hourWat", operator: "greaterThanInclusive", value: 16 },
            { fact: "hourWat", operator: "lessThanInclusive", value: 20 },
          ],
        },
      ],
    },
    event: {
      type: "RUSH_COMMUTE",
      params: {
        id: "transit-commute",
        domain: "TRANSIT",
        icon: "🛵",
        title: "Peak Commute & Fare Window",
        summary: `Rush-hour window in ${facts.state}. Verify road conditions & ask your AI Twin for safer alternate routes.`,
        actionLabel: "Ask Route AI",
        selector: "#sec-pa",
        priority: 80,
      },
    },
  });

  engine.addRule({
    conditions: {
      all: [{ fact: "usdNgn", operator: "greaterThan", value: 0 }],
    },
    event: {
      type: "FINANCE_FX",
      params: {
        id: "finance-fx",
        domain: "FINANCE",
        icon: "💱",
        title: "FX & Market Arbitrage Pulse",
        summary: `Live USD/NGN at ₦${facts.usdNgn?.toLocaleString() ?? "—"}. Compare staple food prices & remote USD gigs today.`,
        actionLabel: "Markets & Jobs",
        selector: "#sec-market",
        priority: 72,
      },
    },
  });

  const { events } = await engine.run({
    aqi: facts.aqi,
    hourWat: facts.hourWat,
    usdNgn: facts.usdNgn ?? 0,
  });

  const insights: DailyLifeInsight[] = events.map(
    (ev) => ev.params as DailyLifeInsight
  );

  // Always include offline Faith + Region-Accurate Market Day intelligence (zero-API)
  const marketInfo = getRegionalMarketDay(facts.state);
  const prayer = getNextPrayerInsight(facts.lat, facts.lng);
  insights.push({
    id: "faith-culture",
    domain: "FAITH",
    icon: "🕌",
    title: `${marketInfo.label} · Next Prayer ${prayer.nextName}`,
    summary: `Today in ${facts.state}: ${marketInfo.label} (${marketInfo.zoneName}) · ${prayer.nextName} at ${prayer.nextTimeWat} WAT.`,
    actionLabel: "Explore Local",
    selector: "#sec-local",
    priority: 76,
  });

  insights.push({
    id: "finance-fx",
    domain: "FINANCE",
    icon: "💱",
    title: facts.bankGovLabel ? `Banks ${facts.bankGovLabel} · FX Pulse` : "FX & Market Arbitrage Pulse",
    summary: `USD/NGN ₦${facts.usdNgn?.toLocaleString() ?? "—"}.${facts.bankGovLabel ? ` Banks & Gov offices: ${facts.bankGovLabel}.` : ""}${facts.nearestAirportCode && facts.flightRisk ? ` Nearest airport (${facts.nearestAirportCode}): ${facts.flightRisk}.` : ""}`,
    actionLabel: "Markets & Local",
    selector: "#sec-market",
    priority: 78,
  });
  if (insights.length < 3) {
    insights.push({
      id: "market-food",
      domain: "MARKET",
      icon: "🌾",
      title: `Daily Food & Hustle Brief (${facts.town})`,
      summary: `Compare verified Rice, Garri, Fuel & POS rates around ${facts.state} and track today's top gigs.`,
      actionLabel: "Open Market Hub",
      selector: "#sec-market",
      priority: 65,
    });
  }

  return insights.sort((a, b) => b.priority - a.priority).slice(0, 3);
}

const SECTION_CATALOG = [
  { id: "pa", title: "AI Digital Twin, Memory & Day Planner", tags: "ai question ask research memory planner route", selector: "#sec-pa" },
  { id: "local", title: "Local Area, Weather, Solar & Rural Truth", tags: "weather rain solar nepa power harmattan business nearby", selector: "#sec-local" },
  { id: "market", title: "Money, Commodity Prices & Verified Jobs", tags: "food rice garri fuel fx dollar naira jobs grants hustle", selector: "#sec-market" },
  { id: "news", title: "News Watch Radar (Nigeria & State)", tags: "breaking news headlines politics economy sports", selector: "#sec-news" },
  { id: "media", title: "Music, Live FM Radio, Live TV & Sports", tags: "music afrobeats gospel radio tv football match", selector: "#sec-media" },
  { id: "sos", title: "24/7 SOS & Emergency Lines (112 / 122)", tags: "emergency police fire ambulance frsc road safety", selector: "#sec-sos" },
];

/**
 * In-browser `@orama/orama` BM25 search across platform sections for instant navigation.
 */
export async function searchPlatformSections(query: string) {
  const db = create({
    schema: {
      id: "string",
      title: "string",
      tags: "string",
      selector: "string",
    },
  });
  await insertMultiple(db, SECTION_CATALOG);
  const res = await search(db, { term: query, tolerance: 1, limit: 4 });
  return res.hits.map((h) => h.document);
}
