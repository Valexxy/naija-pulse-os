import { getZoneForState, type GeoZone } from "./visitor-intel";

export interface CropInfo {
  name: string;
  localName?: string;
  wikiTitle: string;
  emoji: string;
  note: string;
  imageUrl: string;
}

function makeCropPoster(name: string, emoji: string): string {
  const safe = name.replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220" viewBox="0 0 400 220"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#064e3b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="400" height="220" fill="url(#cg)"/><text x="200" y="105" text-anchor="middle" font-size="56">${emoji}</text><text x="200" y="160" text-anchor="middle" fill="#a7f3d0" font-family="sans-serif" font-size="20" font-weight="bold">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const CROP_LIBRARY: Record<string, CropInfo> = {
  yam: {
    name: "Yam",
    localName: "Ji / Iṣu / Doya",
    wikiTitle: "Yam_(vegetable)",
    emoji: "🍠",
    note: "Staple tuber harvested across Benue, Anambra, Enugu, Niger & Taraba.",
    imageUrl: makeCropPoster("Yam", "🍠"),
  },
  cassava: {
    name: "Cassava",
    localName: "Akpu / Gbaguda / Rogo",
    wikiTitle: "Cassava",
    emoji: "🥔",
    note: "Processed into garri, fufu, akpu & industrial starch.",
    imageUrl: makeCropPoster("Cassava", "🥔"),
  },
  rice: {
    name: "Local Rice",
    localName: "Osikapa / Shinkafa / Ìrẹsì",
    wikiTitle: "Rice",
    emoji: "🌾",
    note: "Grown in riverine & lowland basins (Anambra, Ebonyi, Kebbi, Nasarawa).",
    imageUrl: makeCropPoster("Local Rice", "🌾"),
  },
  palmOil: {
    name: "Oil Palm",
    localName: "Nkwụ / Manja / Epo Pupa",
    wikiTitle: "Elaeis_guineensis",
    emoji: "🌴",
    note: "Produces red palm oil, palm kernel oil & brooms across southern Nigeria.",
    imageUrl: makeCropPoster("Oil Palm", "🌴"),
  },
  plantain: {
    name: "Plantain",
    localName: "Ọgẹdẹ / Ogede / Ayaba",
    wikiTitle: "Cooking_banana",
    emoji: "🍌",
    note: "Fried dodo, boli, chips & unripe plantain flour.",
    imageUrl: makeCropPoster("Plantain", "🍌"),
  },
  cocoa: {
    name: "Cocoa",
    localName: "Koko",
    wikiTitle: "Cocoa_bean",
    emoji: "🍫",
    note: "Major export crop in Ondo, Osun, Cross River, Ogun & Oyo.",
    imageUrl: makeCropPoster("Cocoa", "🍫"),
  },
  maize: {
    name: "Maize (Corn)",
    localName: "Ọka / Àgbàdo / Masara",
    wikiTitle: "Maize",
    emoji: "🌽",
    note: "Roasted/boiled street corn, pap (akamu/ogi) & livestock feed.",
    imageUrl: makeCropPoster("Maize", "🌽"),
  },
  groundnut: {
    name: "Groundnut",
    localName: "Gyada / Ẹ̀pà / Ahụekere",
    wikiTitle: "Peanut",
    emoji: "🥜",
    note: "Used for groundnut oil, kuli-kuli & protein-rich snacks across northern Nigeria.",
    imageUrl: makeCropPoster("Groundnut", "🥜"),
  },
  tomato: {
    name: "Tomatoes & Pepper",
    localName: "Tumatir / Ata / Tomato",
    wikiTitle: "Tomato",
    emoji: "🍅",
    note: "Backbone of Nigerian jollof, stews & dry-season irrigation farming.",
    imageUrl: makeCropPoster("Tomatoes", "🍅"),
  },
  onion: {
    name: "Red Onions",
    localName: "Albasa / Àlùbọ́sà / Yabasi",
    wikiTitle: "Onion",
    emoji: "🧅",
    note: "Cultivated heavily in Sokoto, Kebbi, Kano & Kaduna river valleys.",
    imageUrl: makeCropPoster("Red Onions", "🧅"),
  },
  millet: {
    name: "Millet & Sorghum",
    localName: "Gero / Dawa",
    wikiTitle: "Pearl_millet",
    emoji: "🌾",
    note: "Drought-resilient northern grains used for tuwo, kunu & fura.",
    imageUrl: makeCropPoster("Millet & Sorghum", "🌾"),
  },
  coconut: {
    name: "Coconut & Fisheries",
    localName: "Agbon / Aki Bekee",
    wikiTitle: "Coconut",
    emoji: "🥥",
    note: "Coastal & riverine staple for coconut oil, water & smoked fish trade.",
    imageUrl: makeCropPoster("Coconut", "🥥"),
  },
  soybeans: {
    name: "Soybeans & Ginger",
    localName: "Waken Soya / Citta",
    wikiTitle: "Soybean",
    emoji: "🫘",
    note: "High-protein Middle-Belt & Kaduna export & awara/soy-milk staple.",
    imageUrl: makeCropPoster("Soybeans", "🫘"),
  },
};

const STATE_CROPS: Record<string, string[]> = {
  Anambra: ["yam", "rice", "cassava", "palmOil", "maize"],
  Enugu: ["yam", "cassava", "palmOil", "maize"],
  Ebonyi: ["rice", "yam", "cassava", "palmOil"],
  Imo: ["palmOil", "cassava", "yam", "plantain"],
  Abia: ["palmOil", "cassava", "plantain", "yam"],
  Lagos: ["coconut", "cassava", "maize", "plantain"],
  Ondo: ["cocoa", "plantain", "palmOil", "cassava"],
  Ogun: ["cassava", "cocoa", "maize", "palmOil"],
  Oyo: ["cassava", "maize", "yam", "cocoa"],
  Osun: ["cocoa", "yam", "plantain", "maize"],
  Ekiti: ["cocoa", "yam", "rice", "cassava"],
  Rivers: ["plantain", "cassava", "palmOil", "coconut"],
  Bayelsa: ["plantain", "coconut", "palmOil", "cassava"],
  Delta: ["cassava", "palmOil", "plantain", "yam"],
  Edo: ["palmOil", "cassava", "plantain", "cocoa"],
  "Cross River": ["cocoa", "palmOil", "plantain", "cassava"],
  "Akwa Ibom": ["palmOil", "cassava", "plantain", "coconut"],
  Benue: ["yam", "soybeans", "rice", "maize"],
  Nasarawa: ["yam", "rice", "soybeans", "maize"],
  Niger: ["rice", "yam", "maize", "groundnut"],
  Kogi: ["cassava", "yam", "palmOil", "maize"],
  Kwara: ["maize", "cassava", "yam", "soybeans"],
  Plateau: ["tomato", "maize", "yam", "millet"],
  "FCT Abuja": ["yam", "maize", "rice", "tomato"],
  Kano: ["groundnut", "tomato", "onion", "millet"],
  Kaduna: ["maize", "soybeans", "tomato", "groundnut"],
  Katsina: ["millet", "groundnut", "tomato", "onion"],
  Sokoto: ["onion", "millet", "groundnut", "rice"],
  Kebbi: ["rice", "onion", "millet", "groundnut"],
  Jigawa: ["millet", "groundnut", "rice", "tomato"],
  Zamfara: ["millet", "groundnut", "rice", "onion"],
  Borno: ["millet", "groundnut", "onion", "maize"],
  Yobe: ["millet", "groundnut", "onion", "tomato"],
  Adamawa: ["maize", "rice", "groundnut", "yam"],
  Taraba: ["yam", "rice", "maize", "soybeans"],
  Bauchi: ["millet", "maize", "groundnut", "tomato"],
  Gombe: ["maize", "millet", "groundnut", "tomato"],
};

const ZONE_CROPS: Record<GeoZone, string[]> = {
  "South-East": ["yam", "cassava", "rice", "palmOil"],
  "South-West": ["cocoa", "cassava", "plantain", "maize"],
  "South-South": ["plantain", "palmOil", "cassava", "coconut"],
  "North-Central": ["yam", "rice", "soybeans", "maize"],
  "North-West": ["groundnut", "millet", "onion", "tomato"],
  "North-East": ["millet", "groundnut", "maize", "tomato"],
};

export function getLocalCropsForState(stateName: string): CropInfo[] {
  const clean = stateName.replace(/\s+state$/i, "").trim();
  const keys = STATE_CROPS[clean] || ZONE_CROPS[getZoneForState(clean)];
  return keys.map((k) => CROP_LIBRARY[k]).filter(Boolean);
}
