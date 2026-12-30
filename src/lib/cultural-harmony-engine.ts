import { getRegionalMarketDay } from "./daily-life-intelligence";

export type CommunityLens = "ALL_HARMONY" | "MUSLIM" | "CHRISTIAN" | "TRADITIONAL";
export type NigeriaGeoZone = "NW" | "NE" | "NC" | "SW" | "SE" | "SS";

export interface CityCulturalContext {
  state: string;
  town: string;
  zone: NigeriaGeoZone;
  zoneLabel: string;
  localGreeting: string;
  greetingMeaning: string;
  heritageNote: string;
  marketDay?: string;
  accentClass: string;
}

const NW_STATES = /kano|kaduna|katsina|sokoto|kebbi|zamfara|jigawa/i;
const NE_STATES = /borno|yobe|adamawa|bauchi|gombe|taraba/i;
const NC_STATES = /abuja|fct|niger|kwara|kogi|benue|nasarawa|plateau/i;
const SW_STATES = /lagos|ogun|oyo|osun|ondo|ekiti/i;
const SE_STATES = /anambra|enugu|imo|abia|ebonyi/i;

const IGBO_MARKET_DAYS = ["Eke", "Orie", "Afọ", "Nkwo"] as const;

export function getIgboMarketDay(): string {
  // Synced to WAT (UTC+1) where 2026-12-29 is Nkwo (index 3) in the 4-day Eke-Orie-Afo-Nkwo cycle
  const watDayIndex = Math.floor((Date.now() + 3_600_000) / 86_400_000) + 3;
  return `${IGBO_MARKET_DAYS[((watDayIndex % 4) + 4) % 4]} Market Day`;
}

export function getCityCulturalContext(stateRaw: string, townRaw: string): CityCulturalContext {
  const state = (stateRaw || "Nigeria").replace(/\s+state$/i, "").trim();
  const town = (townRaw || state || "Nigeria").trim();
  const regionalMarket = getRegionalMarketDay(state).label;

  if (NW_STATES.test(state)) {
    return {
      state,
      town,
      zone: "NW",
      zoneLabel: "North-West · Arewa Heritage",
      localGreeting: "Sannu da zuwa · Barka da rana",
      greetingMeaning: "Warm Hausa welcome — peace and goodwill to every resident & guest",
      heritageNote: `${town} blends centuries-old Arewa hospitality & commerce with diverse communities across Sabon Gari and new layouts.`,
      marketDay: regionalMarket,
      accentClass: "border-amber-500/35 from-amber-950/30 via-slate-950 to-emerald-950/20",
    };
  }
  if (NE_STATES.test(state)) {
    return {
      state,
      town,
      zone: "NE",
      zoneLabel: "North-East · Savanna & Kanuri Heritage",
      localGreeting: "Barka da zuwa · Ndawul",
      greetingMeaning: "Warm Savanna welcome across Hausa, Fulfulde & Kanuri communities",
      heritageNote: `${town} carries deep trans-Saharan trade, scholarship, and resilient community spirit.`,
      marketDay: regionalMarket,
      accentClass: "border-amber-500/35 from-amber-950/30 via-slate-950 to-cyan-950/20",
    };
  }
  if (NC_STATES.test(state)) {
    return {
      state,
      town,
      zone: "NC",
      zoneLabel: "North-Central · Confluence & Unity",
      localGreeting: "Welcome · Sannu · Ẹ káàbọ̀",
      greetingMeaning: "Nigeria's Middle Belt & Capital crossroads — pluralistic, welcoming & vibrant",
      heritageNote: `${town} brings together diverse Nigerian cultures, faiths, and civic institutions in daily harmony.`,
      marketDay: regionalMarket,
      accentClass: "border-cyan-500/35 from-cyan-950/30 via-slate-950 to-emerald-950/20",
    };
  }
  if (SW_STATES.test(state)) {
    return {
      state,
      town,
      zone: "SW",
      zoneLabel: "South-West · Oduduwa & Cosmopolitan",
      localGreeting: "Ẹ káàbọ̀ · Ẹ kú ọjọ́",
      greetingMeaning: "Warm Yoruba welcome — mutual respect across faiths and neighborhoods",
      heritageNote: `${town} thrives on Yoruba Omoluabi values, bustling commerce, and vibrant interfaith neighborhood life.`,
      marketDay: regionalMarket,
      accentClass: "border-emerald-500/35 from-emerald-950/30 via-slate-950 to-indigo-950/20",
    };
  }
  if (SE_STATES.test(state)) {
    return {
      state,
      town,
      zone: "SE",
      zoneLabel: "South-East · Igbo Heartland",
      localGreeting: "Nnọọ · Ndewo",
      greetingMeaning: "Warm Igbo welcome — community solidarity & enterprise",
      heritageNote: `${town} is anchored in Igbo enterprise, faith, and the traditional 4-day market rhythm.`,
      marketDay: regionalMarket,
      accentClass: "border-cyan-500/35 from-indigo-950/30 via-slate-950 to-cyan-950/20",
    };
  }

  return {
    state,
    town,
    zone: "SS",
    zoneLabel: "South-South · Niger Delta & Coastal Heritage",
    localGreeting: "Mìgwo · Idara · Do",
    greetingMeaning: "Warm Niger Delta & coastal welcome across Edo, Ijaw, Efik, Ibibio & Urhobo",
    heritageNote: `${town} celebrates rich riverine, royal, and coastal traditions alongside modern commerce.`,
    marketDay: regionalMarket,
    accentClass: "border-teal-500/35 from-teal-950/30 via-slate-950 to-slate-950",
  };
}
