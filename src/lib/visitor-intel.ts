export type GeoZone =
  | "South-East"
  | "South-West"
  | "South-South"
  | "North-Central"
  | "North-West"
  | "North-East";

export interface VisitorGuideData {
  state: string;
  zone: GeoZone;
  capital: string;
  village: {
    marketCycle: string;
    palaceEtiquette: string;
    telecomAndCash: string;
    lastMileAccess: string;
    waterAndHealth: string;
  };
  town: {
    transitAndFares: string;
    powerAndWork: string;
    healthAndBanking: string;
    foodAndLodging: string;
    advisoriesAndTraffic: string;
  };
}

const STATE_ZONE_MAP: Record<string, GeoZone> = {
  Abia: "South-East",
  Anambra: "South-East",
  Ebonyi: "South-East",
  Enugu: "South-East",
  Imo: "South-East",
  Ekiti: "South-West",
  Lagos: "South-West",
  Ogun: "South-West",
  Ondo: "South-West",
  Osun: "South-West",
  Oyo: "South-West",
  "Akwa Ibom": "South-South",
  Bayelsa: "South-South",
  "Cross River": "South-South",
  Delta: "South-South",
  Edo: "South-South",
  Rivers: "South-South",
  Benue: "North-Central",
  "FCT Abuja": "North-Central",
  Kogi: "North-Central",
  Kwara: "North-Central",
  Nasarawa: "North-Central",
  Niger: "North-Central",
  Plateau: "North-Central",
  Jigawa: "North-West",
  Kaduna: "North-West",
  Kano: "North-West",
  Katsina: "North-West",
  Kebbi: "North-West",
  Sokoto: "North-West",
  Zamfara: "North-West",
  Adamawa: "North-East",
  Bauchi: "North-East",
  Borno: "North-East",
  Gombe: "North-East",
  Taraba: "North-East",
  Yobe: "North-East",
};

const STATE_DISCO: Record<string, string> = {
  Anambra: "EEDC (Enugu Electricity Distribution Co.)",
  Enugu: "EEDC",
  Imo: "EEDC",
  Abia: "EEDC / Aba Power",
  Ebonyi: "EEDC",
  Lagos: "EKEDC / IKEDC",
  Ogun: "IBEDC / IKEDC",
  Oyo: "IBEDC",
  Osun: "IBEDC",
  Ondo: "BEDC",
  Ekiti: "BEDC",
  Edo: "BEDC",
  Delta: "BEDC",
  Rivers: "PHED",
  "Akwa Ibom": "PHED",
  Bayelsa: "PHED",
  "Cross River": "PHED",
  "FCT Abuja": "AEDC (Abuja Electricity)",
  Niger: "AEDC",
  Nasarawa: "AEDC",
  Kogi: "AEDC",
  Kaduna: "KAEDCO",
  Kebbi: "KAEDCO",
  Sokoto: "KAEDCO",
  Zamfara: "KAEDCO",
  Kano: "KEDCO",
  Katsina: "KEDCO",
  Jigawa: "KEDCO",
  Bauchi: "JED",
  Gombe: "JED",
  Plateau: "JED",
  Benue: "JED",
  Borno: "YEDC",
  Yobe: "YEDC",
  Adamawa: "YEDC",
  Taraba: "YEDC",
  Kwara: "IBEDC",
};

const STATE_TRAFFIC_AGENCY: Record<string, string> = {
  Lagos: "LASTMA & FRSC",
  Anambra: "ARTMA & FRSC",
  Kano: "KAROTA & FRSC",
  Oyo: "OYRTMA & FRSC",
  Ogun: "TRACE & FRSC",
  Kaduna: "KASTLEA & FRSC",
  Rivers: "TIMARIV & FRSC",
  Edo: "EDSTMA & FRSC",
  "FCT Abuja": "DRTS (VIO) & FRSC",
};

export function getZoneForState(stateName: string): GeoZone {
  return STATE_ZONE_MAP[stateName] || "North-Central";
}

export function buildVisitorGuide(stateName: string, townName?: string, capital = "State Capital"): VisitorGuideData {
  const zone = getZoneForState(stateName);
  const place = townName && townName !== stateName ? `${townName}, ${stateName}` : stateName;
  const disco = STATE_DISCO[stateName] || "Regional DisCo";
  const traffic = STATE_TRAFFIC_AGENCY[stateName] || "State Traffic Agency & FRSC";

  const zoneVillageDefaults: Record<GeoZone, VisitorGuideData["village"]> = {
    "South-East": {
      marketCycle: `4-day Igbo market cycle (Eke, Orie, Afọ, Nkwọ). Ask locals which day is main market in ${place} for fresh yams, palm oil, and transport.`,
      palaceEtiquette: "Greet elders with 'Ndewo'. Ask before photographing traditional palaces (Igwe/Obi/Eze), shrines, or masquerade outings.",
      telecomAndCash: "Keep ₦5,000–₦15,000 in smaller notes; POS agents operate near main junctions. MTN & Airtel usually lead rural 4G/3G.",
      lastMileAccess: "Keke & Okada connect paved junctions to inner villages; confirm return fare before dusk during rainy season.",
      waterAndHealth: "Use sealed sachet/bottled water or borehole taps. Primary Health Centres (PHC) & patent medicine stores sit near the central market.",
    },
    "South-West": {
      marketCycle: `5-day Yoruba market cycle (Ọjà). Morning hours (7am–12pm) offer best farm produce, garri, cocoa, and pepper prices around ${place}.`,
      palaceEtiquette: "Greet respectfully ('Ẹ káàárọ̀ / Ẹ káàsán'). Seek permission at Oba/Baale palaces and observe Oro/festival curfew notices.",
      telecomAndCash: "Carry cash for inner-village Okada & farm-gate buys; POS kiosks cluster around town squares. Verify network bars before transfers.",
      lastMileAccess: "Okada and Korope buses link highway junctions to interior settlements; agree fares upfront.",
      waterAndHealth: "Stick to sealed bottled/sachet water; check nearest PHC or community pharmacy before nightfall.",
    },
    "South-South": {
      marketCycle: `Weekly & 4-day riverine/upland market rotations in ${place} — peak fresh fish, plantain, and garri trading happens early morning.`,
      palaceEtiquette: "Respect community youth/elders councils and Amanyanabo/Oba/Obi palace customs; ask before filming waterfronts or shrines.",
      telecomAndCash: "POS agents are common at waterfront jetties and junctions; carry cash when boarding speedboats or canoes.",
      lastMileAccess: "Confirm boat/ferry departure windows & life-jacket availability for creek crossings, or Okada fares on upland feeder roads.",
      waterAndHealth: "Use treated/bottled water; locate the nearest PHC or General Hospital before traveling into remote creeks.",
    },
    "North-Central": {
      marketCycle: `Weekly Kasuwa market days rotate by ward around ${place} — best days for grains, yams, Shea butter, and livestock.`,
      palaceEtiquette: "Respect Emir/Chief/Tor palace protocols, dress modestly in rural wards, and greet elders warmly ('Sannu').",
      telecomAndCash: "Keep cash handy for rural markets; MTN/Airtel signal is strongest along federal highways and ward centers.",
      lastMileAccess: "Okada and Hilux/bush taxis serve unpaved farm roads; travel between villages in daylight.",
      waterAndHealth: "Use sealed water; nearest PHC and community dispensaries are anchored in LGA headquarters.",
    },
    "North-West": {
      marketCycle: `Vibrant weekly Kasuwa market days in ${place} — grains, onions, tomatoes, textiles, and livestock trade from early morning.`,
      palaceEtiquette: "Greet with 'Sannu / Barkanku'. Dress modestly, seek consent before taking photos, and respect Emirate/Hakimi customs.",
      telecomAndCash: "Carry cash for rural markets and livestock stalls; POS stands operate near motor parks and mosque plazas.",
      lastMileAccess: "Keke/Achaba (Okada) and commercial Golf cars link LGA roads to villages; plan inter-village trips during daylight.",
      waterAndHealth: "Carry extra drinking water in dry/Harmattan heat; verify the nearest PHC or General Hospital in the LGA center.",
    },
    "North-East": {
      marketCycle: `Weekly Kasuwa market days in ${place} anchor grain, groundnut, and cattle trade; morning hours have highest footfall.`,
      palaceEtiquette: "Dress modestly, greet elders with 'Sannu', and check in with local ward heads or hospitality hosts on arrival.",
      telecomAndCash: "Keep physical cash for rural errands; confirm mobile signal and road clearance updates before leaving town centers.",
      lastMileAccess: "Use registered motor parks and daylight transit along trunk roads; check local travel advisories for remote wards.",
      waterAndHealth: "Stay hydrated in Harmattan/dry heat; use sealed water and note nearest General Hospital or PHC.",
    },
  };

  return {
    state: stateName,
    zone,
    capital,
    village: zoneVillageDefaults[zone],
    town: {
      transitAndFares: `Intercity motor parks and Keke/bus hubs center around ${capital} & ${place}. Peak rush hours: 7:30–9:30am and 4:30–7:00pm.`,
      powerAndWork: `Grid supply via ${disco}. Solar/inverter cafes and co-working hubs cluster near commercial centers and university corridors.`,
      healthAndBanking: `24/7 General/Teaching Hospitals, pharmacies, and commercial bank/ATM corridors are concentrated in ${capital} & major LGA centers.`,
      foodAndLodging: `Hotels and shortlets range from budget guest houses to business suites; sample verified local eateries and sealed water.`,
      advisoriesAndTraffic: `Enforced by ${traffic}. Observe monthly sanitation hours, market-day gridlock, and dial 112 for emergencies.`,
    },
  };
}
