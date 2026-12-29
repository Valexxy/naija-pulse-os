/**
 * Smart Nigerian Date, Public Holiday, Business Hours & Commodity Price Validation Engine
 * All time checks use WAT (Africa/Lagos).
 */

export interface NigeriaDayStatus {
  watDateStr: string; // YYYY-MM-DD in Africa/Lagos
  watHour: number;
  weekday: string;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName: string | null;
}

const FIXED_NG_HOLIDAYS: Array<{ monthDay: string; name: string }> = [
  { monthDay: "01-01", name: "New Year's Day" },
  { monthDay: "05-01", name: "Workers' Day" },
  { monthDay: "06-12", name: "Democracy Day" },
  { monthDay: "10-01", name: "Independence Day" },
  { monthDay: "12-25", name: "Christmas Day" },
  { monthDay: "12-26", name: "Boxing Day" },
];

// Dynamic Nager.Date holiday cache (client & server)
const holidayCache: Record<string, Record<string, string>> = {};

export async function preloadNigeriaHolidays(year: number): Promise<void> {
  const key = String(year);
  if (holidayCache[key]) return;
  try {
    const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/NG`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return;
    const arr = (await res.json()) as Array<{ date: string; localName?: string; name?: string }>;
    const map: Record<string, string> = {};
    for (const h of arr) {
      if (h.date) map[h.date] = h.name || h.localName || "Public Holiday";
    }
    holidayCache[key] = map;
  } catch {}
}

export function getNigeriaDayStatus(now = new Date()): NigeriaDayStatus {
  const watDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const watHour = parseInt(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      hour12: false,
    }).format(now),
    10
  );

  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos",
    weekday: "short",
  }).format(now);

  const isWeekend = weekday === "Sat" || weekday === "Sun";
  const year = watDateStr.slice(0, 4);
  const mmdd = watDateStr.slice(5, 10);

  // 1. Check live Nager.Date cache first
  let holidayName: string | null = holidayCache[year]?.[watDateStr] ?? null;

  // 2. Check fixed statutory holidays
  if (!holidayName) {
    const fixed = FIXED_NG_HOLIDAYS.find((h) => h.monthDay === mmdd);
    if (fixed) holidayName = fixed.name;
  }

  // 3. Nigerian Public Holidays Act: if fixed holiday fell on Sat/Sun, Monday/Tuesday is observed
  if (!holidayName && weekday === "Mon") {
    const yesterday = new Date(now.getTime() - 86_400_000);
    const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);
    const yMmdd = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(yesterday).slice(5, 10);
    const tMmdd = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(twoDaysAgo).slice(5, 10);
    const sunHit = FIXED_NG_HOLIDAYS.find((h) => h.monthDay === yMmdd);
    const satHit = FIXED_NG_HOLIDAYS.find((h) => h.monthDay === tMmdd);
    if (sunHit) holidayName = `${sunHit.name} (Observed)`;
    else if (satHit) holidayName = `${satHit.name} (Observed)`;
  }

  return {
    watDateStr,
    watHour,
    weekday,
    isWeekend,
    isHoliday: Boolean(holidayName),
    holidayName,
  };
}

export function evaluateBusinessOpenStatus(params: {
  openingHours: string;
  closingHours: string;
  emergency?: boolean;
  type?: string;
  name?: string;
}): { open: boolean; label: string; displayHours?: string } {
  const { openingHours, closingHours, emergency, type, name } = params;
  const day = getNigeriaDayStatus();
  const n = (name || "").toLowerCase();

  // Essential 24/7 services (Blood Banks, Hospitals, Hotels, Police, Fire) stay open on holidays
  const isBloodBank = /\bblood\s*bank\b/i.test(n);
  if (
    isBloodBank ||
    emergency ||
    type === "hospital" ||
    type === "hotel" ||
    /24\s*\/\s*7|24\s*hours/i.test(`${openingHours} ${closingHours}`)
  ) {
    return {
      open: true,
      label: day.isHoliday ? "Open · 24/7 Holiday" : "Open Now",
    };
  }

  // Banks, Gov Ministries, Courts, & Formal Corporate Offices close on Weekends & Nigerian Public Holidays
  const isBankOrGov =
    (!isBloodBank && (type === "bank" || /\b(bank|gtbank|access|zenith|uba|first bank|fidelity|polaris|stanbic|ecobank|fcmb|union bank|wema|sterling|jaiz|moniepoint|opay)\b/i.test(n))) ||
    /\b(ministry|secretariat|council|court|embassy|customs|immigration|frsc office|nimc)\b/i.test(n);

  if (isBankOrGov) {
    if (day.isHoliday) {
      return {
        open: false,
        label: `Closed (${day.holidayName})`,
        displayHours: "Mon-Fri 8:00 AM - 4:00 PM (Closed Holidays)",
      };
    }
    if (day.isWeekend) {
      return {
        open: false,
        label: "Closed (Weekend)",
        displayHours: "Mon-Fri 8:00 AM - 4:00 PM",
      };
    }
    const open = day.watHour >= 8 && day.watHour < 16;
    return {
      open,
      label: open ? "Open Now" : "Closed",
      displayHours: "8:00 AM - 4:00 PM",
    };
  }

  const parseHr = (s: string, fallback: number) => {
    const m = s.match(/(\d{1,2})(?::\d{2})?\s*(AM|PM)?/i);
    if (!m) return fallback;
    let h = parseInt(m[1], 10);
    if (/pm/i.test(m[2] || "") && h < 12) h += 12;
    if (/am/i.test(m[2] || "") && h === 12) h = 0;
    return h;
  };

  const rangeMatch = `${openingHours} ${closingHours}`.match(
    /(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)\s*[-–to]+\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)/i
  );
  const openH = rangeMatch ? parseHr(rangeMatch[1], 8) : parseHr(openingHours, 8);
  const closeH = rangeMatch ? parseHr(rangeMatch[2], 19) : parseHr(closingHours, 19);
  const open =
    openH === closeH
      ? day.watHour >= 8 && day.watHour < 18
      : closeH > openH
        ? day.watHour >= openH && day.watHour < closeH
        : day.watHour >= openH || day.watHour < closeH;

  return {
    open,
    label: open ? (day.isHoliday ? "Open (Holiday Hours)" : "Open Now") : "Closed",
  };
}

const COMMODITY_BOUNDS: Array<{ match: RegExp; min: number; max: number }> = [
  { match: /petrol|pms/i, min: 700, max: 2500 },
  { match: /diesel|ago/i, min: 900, max: 3000 },
  { match: /cooking\s*gas|lpg/i, min: 800, max: 2600 },
  { match: /rice/i, min: 35000, max: 165000 },
  { match: /beans/i, min: 30000, max: 185000 },
  { match: /semovita|garri|yam|maize/i, min: 15000, max: 120000 },
];

export function validateCommodityPriceAndDate(
  commodity: string,
  priceNgn: number,
  dateStr?: string
): { validPriceNgn: number; validDate: string; isOutlier: boolean; isFresh: boolean } {
  const rule = COMMODITY_BOUNDS.find((r) => r.match.test(commodity));
  let validPriceNgn = Math.round(Number(priceNgn) || 0);
  let isOutlier = false;
  if (rule && (validPriceNgn < rule.min || validPriceNgn > rule.max)) {
    isOutlier = true;
    validPriceNgn = Math.min(rule.max, Math.max(rule.min, validPriceNgn));
  }

  const todayWat = getNigeriaDayStatus().watDateStr;
  const parsedMs = dateStr ? Date.parse(dateStr) : NaN;
  const nowMs = Date.now();
  const isFuture = !Number.isNaN(parsedMs) && parsedMs > nowMs + 86_400_000;
  const isStale = !Number.isNaN(parsedMs) && nowMs - parsedMs > 14 * 86_400_000;
  const validDate = !dateStr || Number.isNaN(parsedMs) || isFuture ? todayWat : dateStr.slice(0, 10);

  return {
    validPriceNgn,
    validDate,
    isOutlier,
    isFresh: !isFuture && !isStale,
  };
}
