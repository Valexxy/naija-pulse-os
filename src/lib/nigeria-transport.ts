export interface RegionalTransportModes {
  slot1Label: string; // e.g. OKADA / ACHABA / PAINTED TAXI
  slot2Label: string; // e.g. SHUTTLE BUS / KEKE MARWA / ADAIDAITA SAHU / MICRA TAXI
  slot3Label: string; // e.g. TOWN CAB / DANFO & KOROPE / BRT / SPEEDBOAT
  allModesSummary: string;
}

/**
 * Authentic Nigerian state & town-specific public transport modes across all 36 states + FCT.
 * Prevents Lagos-only labels (Danfo) or restricted modes (e.g. Keke in Okpoko/inner corridors)
 * from appearing in cities that use different local transit.
 */
export function getNigerianTransportModes(state?: string, town?: string): RegionalTransportModes {
  const s = (state || "").replace(/\s+state$/i, "").trim().toLowerCase();
  const t = (town || "").trim().toLowerCase();

  // Okpoko / Ogbaru / Onitsha Owerri-Rd corridor (Anambra): Okada, Anambra Shuttle Bus, Town Cab / InDrive (no Danfo, no Keke in Okpoko)
  if (t.includes("okpoko") || t.includes("ogbaru") || t.includes("atani")) {
    return {
      slot1Label: "🏍️ OKADA (BIKE)",
      slot2Label: "🚐 SHUTTLE BUS",
      slot3Label: "🚕 TOWN CAB / RIDE",
      allModesSummary: "Okada, Anambra Shuttle Bus, Town Cab / InDrive, Interstate Hiace",
    };
  }

  // Anambra State (Awka, Onitsha, Nnewi, Ekwulobia)
  if (s === "anambra") {
    return {
      slot1Label: "🏍️ OKADA (BIKE)",
      slot2Label: "🚐 ANAMBRA SHUTTLE",
      slot3Label: "🚕 TOWN CAB / BOLT",
      allModesSummary: "Anambra Shuttle Bus, Okada, Keke (Awka/Nnewi zones), Town Cab, Bolt/InDrive",
    };
  }

  // Lagos State
  if (s === "lagos") {
    return {
      slot1Label: "🏍️ OKADA (LAST-MILE)",
      slot2Label: "🛺 KEKE MARWA",
      slot3Label: "🚌 DANFO / KOROPE / BRT",
      allModesSummary: "Danfo, Korope, BRT, Blue/Red Rail, Keke Marwa, Lagos Ferry, Bolt/Uber/LagRide",
    };
  }

  // FCT Abuja
  if (s.includes("abuja") || s.includes("fct")) {
    return {
      slot1Label: "🚕 PAINTED TAXI (ALONG)",
      slot2Label: "🛺 KEKE (SATELLITE TOWNS)",
      slot3Label: "🚘 BOLT / UBER / BRT",
      allModesSummary: "Painted Abuja Taxi (Along), Abuja Rail, El-Rufai/BRT Bus, Satellite Keke, Bolt/Uber",
    };
  }

  // Oyo / Ibadan / South-West outside Lagos
  if (s === "oyo" || t.includes("ibadan")) {
    return {
      slot1Label: "🏍️ OKADA",
      slot2Label: "🚕 MICRA TAXI",
      slot3Label: "🚌 KOROPE / OMITUNTUN BUS",
      allModesSummary: "Micra Taxi, Korope, Omituntun Mass Transit Bus, Okada, Keke",
    };
  }
  if (["ogun", "osun", "ondo", "ekiti"].includes(s)) {
    return {
      slot1Label: "🏍️ OKADA",
      slot2Label: "🛺 KEKE NAPEP",
      slot3Label: "🚐 KOROPE / TOWN CAB",
      allModesSummary: "Korope, Town Cab, Okada, Keke Napep, Interstate Hiace",
    };
  }

  // South-East (Enugu, Abia, Imo, Ebonyi)
  if (["enugu", "abia", "imo", "ebonyi"].includes(s)) {
    return {
      slot1Label: "🏍️ OKADA",
      slot2Label: "🛺 KEKE NAPEP",
      slot3Label: "🚐 SHUTTLE / TOWN BUS",
      allModesSummary: "Shuttle Bus (Enugu/Owerri/Aba), Keke Napep, Okada, Town Cab, Bolt",
    };
  }

  // Rivers & Bayelsa (includes riverine speedboat/ferry)
  if (s === "rivers" || s === "bayelsa") {
    return {
      slot1Label: "🚕 DROP / TOWN CAB",
      slot2Label: "🛺 KEKE",
      slot3Label: s === "bayelsa" ? "🚤 SPEEDBOAT / BUS" : "🚌 PH TOWN BUS / BOLT",
      allModesSummary: "Drop Taxi, Town Bus, Keke, Speedboat/Ferry (Riverine), Bolt/InDrive",
    };
  }

  // South-South (Delta, Edo, Akwa Ibom, Cross River)
  if (["delta", "edo", "akwa ibom", "cross river"].includes(s)) {
    return {
      slot1Label: "🏍️ OKADA",
      slot2Label: "🛺 KEKE",
      slot3Label: "🚌 TOWN BUS / CAB",
      allModesSummary: "Town Bus (Edo/Ibom/Warri), Keke, Okada, Drop Taxi, Bolt",
    };
  }

  // Northern Nigeria (North-West, North-East, North-Central)
  if (
    ["kano", "kaduna", "katsina", "kebbi", "sokoto", "zamfara", "jigawa", "borno", "yobe", "adamawa", "bauchi", "gombe", "taraba", "niger", "kwara", "kogi", "benue", "nasarawa", "plateau"].includes(s)
  ) {
    return {
      slot1Label: "🏍️ ACHABA / OKADA",
      slot2Label: "🛺 ADAIDAITA SAHU (KEKE)",
      slot3Label: "🚕 KABU-KABU / TOWN BUS",
      allModesSummary: "Adaidaita Sahu (Keke), Achaba, Kabu-Kabu Taxi, State Mass Transit Bus",
    };
  }

  return {
    slot1Label: "🏍️ OKADA",
    slot2Label: "🚐 SHUTTLE / KEKE",
    slot3Label: "🚕 TOWN CAB / BUS",
    allModesSummary: "Town Bus, Shuttle, Keke, Okada, Town Cab",
  };
}
