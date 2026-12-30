export interface StateLocalDirectoryMeta {
  disco: { name: string; fullName: string; support: string };
  energy: { lpg12kgNgn: number; dieselNgn: number; petrolNgn: number };
  club: { name: string; stadium: string };
  legalAidPhone: string;
}

const DISCO_EEDC = { name: "EEDC", fullName: "Enugu Electricity Distribution Co.", support: "084-700-100" };
const DISCO_KEDCO = { name: "KEDCO", fullName: "Kano Electricity Distribution Co.", support: "0700-5555-111" };
const DISCO_AEDC = { name: "AEDC", fullName: "Abuja Electricity Distribution Co.", support: "0803-907-0070" };
const DISCO_PHED = { name: "PHED", fullName: "Port Harcourt Electricity Distribution Co.", support: "0813-983-4000" };
const DISCO_IBEDC = { name: "IBEDC", fullName: "Ibadan Electricity Distribution Co.", support: "0700-123-9999" };
const DISCO_BEDC = { name: "BEDC", fullName: "Benin Electricity Distribution Co.", support: "0803-901-2323" };
const DISCO_JED = { name: "JED", fullName: "Jos Electricity Distribution Co.", support: "0706-979-6766" };
const DISCO_KAEDCO = { name: "KAEDCO", fullName: "Kaduna Electric", support: "0700-225-5523" };
const DISCO_YEDC = { name: "YEDC", fullName: "Yola Electricity Distribution Co.", support: "0903-885-3365" };
const DISCO_LAGOS = { name: "EKEDC / IKEDC", fullName: "Eko & Ikeja Electric", support: "0700-022-5543" };

const STATE_DIR: Record<string, StateLocalDirectoryMeta> = {
  Abia: { disco: DISCO_EEDC, energy: { lpg12kgNgn: 14800, dieselNgn: 1220, petrolNgn: 940 }, club: { name: "Enyimba FC", stadium: "Enyimba Int'l Stadium, Aba" }, legalAidPhone: "0800-000-0112" },
  Adamawa: { disco: DISCO_YEDC, energy: { lpg12kgNgn: 16200, dieselNgn: 1320, petrolNgn: 990 }, club: { name: "Adamawa United", stadium: "Ribadu Square, Yola" }, legalAidPhone: "0800-000-0112" },
  "Akwa Ibom": { disco: DISCO_PHED, energy: { lpg12kgNgn: 14400, dieselNgn: 1190, petrolNgn: 930 }, club: { name: "Akwa United", stadium: "Godswill Akpabio Int'l Stadium, Uyo" }, legalAidPhone: "0800-000-0112" },
  Anambra: { disco: DISCO_EEDC, energy: { lpg12kgNgn: 14900, dieselNgn: 1230, petrolNgn: 945 }, club: { name: "Anambra Warriors", stadium: "Awka City Stadium" }, legalAidPhone: "0800-000-0112" },
  Bauchi: { disco: DISCO_JED, energy: { lpg12kgNgn: 15800, dieselNgn: 1290, petrolNgn: 970 }, club: { name: "Wikki Tourists", stadium: "Abubakar Tafawa Balewa Stadium" }, legalAidPhone: "0800-000-0112" },
  Bayelsa: { disco: DISCO_PHED, energy: { lpg12kgNgn: 14500, dieselNgn: 1180, petrolNgn: 935 }, club: { name: "Bayelsa United", stadium: "Samson Siasia Stadium, Yenagoa" }, legalAidPhone: "0800-000-0112" },
  Benue: { disco: DISCO_JED, energy: { lpg12kgNgn: 15400, dieselNgn: 1260, petrolNgn: 960 }, club: { name: "Lobi Stars", stadium: "Aper Aku Stadium, Makurdi" }, legalAidPhone: "0800-000-0112" },
  Borno: { disco: DISCO_YEDC, energy: { lpg12kgNgn: 16500, dieselNgn: 1350, petrolNgn: 1010 }, club: { name: "El-Kanemi Warriors", stadium: "El-Kanemi Stadium, Maiduguri" }, legalAidPhone: "0800-000-0112" },
  "Cross River": { disco: DISCO_PHED, energy: { lpg12kgNgn: 14600, dieselNgn: 1200, petrolNgn: 940 }, club: { name: "Calabar Rovers", stadium: "U.J. Esuene Stadium, Calabar" }, legalAidPhone: "0800-000-0112" },
  Delta: { disco: DISCO_BEDC, energy: { lpg12kgNgn: 14500, dieselNgn: 1190, petrolNgn: 930 }, club: { name: "Warri Wolves", stadium: "Stephen Keshi Stadium, Asaba" }, legalAidPhone: "0800-000-0112" },
  Ebonyi: { disco: DISCO_EEDC, energy: { lpg12kgNgn: 15100, dieselNgn: 1240, petrolNgn: 950 }, club: { name: "Abakaliki FC", stadium: "Pa Ngele Oruta Stadium" }, legalAidPhone: "0800-000-0112" },
  Edo: { disco: DISCO_BEDC, energy: { lpg12kgNgn: 14600, dieselNgn: 1200, petrolNgn: 935 }, club: { name: "Bendel Insurance", stadium: "Samuel Ogbemudia Stadium, Benin" }, legalAidPhone: "0800-000-0112" },
  Ekiti: { disco: DISCO_BEDC, energy: { lpg12kgNgn: 14900, dieselNgn: 1230, petrolNgn: 945 }, club: { name: "Ekiti United", stadium: "Oluyemi Kayode Stadium, Ado-Ekiti" }, legalAidPhone: "0800-000-0112" },
  Enugu: { disco: DISCO_EEDC, energy: { lpg12kgNgn: 14800, dieselNgn: 1220, petrolNgn: 940 }, club: { name: "Rangers Int'l", stadium: "Nnamdi Azikiwe Stadium, Enugu" }, legalAidPhone: "0800-000-0112" },
  "FCT Abuja": { disco: DISCO_AEDC, energy: { lpg12kgNgn: 15200, dieselNgn: 1240, petrolNgn: 945 }, club: { name: "Abuja City FC", stadium: "Moshood Abiola National Stadium" }, legalAidPhone: "0800-000-0112" },
  Gombe: { disco: DISCO_JED, energy: { lpg12kgNgn: 15900, dieselNgn: 1300, petrolNgn: 980 }, club: { name: "Gombe United", stadium: "Pantami Stadium, Gombe" }, legalAidPhone: "0800-000-0112" },
  Imo: { disco: DISCO_EEDC, energy: { lpg12kgNgn: 14900, dieselNgn: 1230, petrolNgn: 945 }, club: { name: "Heartland FC", stadium: "Dan Anyiam Stadium, Owerri" }, legalAidPhone: "0800-000-0112" },
  Jigawa: { disco: DISCO_KEDCO, energy: { lpg12kgNgn: 15800, dieselNgn: 1290, petrolNgn: 970 }, club: { name: "Jigawa Golden Stars", stadium: "Dutse Township Stadium" }, legalAidPhone: "0800-000-0112" },
  Kaduna: { disco: DISCO_KAEDCO, energy: { lpg12kgNgn: 15500, dieselNgn: 1260, petrolNgn: 955 }, club: { name: "Kaduna United", stadium: "Ahmadu Bello Stadium, Kaduna" }, legalAidPhone: "0800-000-0112" },
  Kano: { disco: DISCO_KEDCO, energy: { lpg12kgNgn: 15600, dieselNgn: 1270, petrolNgn: 960 }, club: { name: "Kano Pillars", stadium: "Sani Abacha Stadium, Kano" }, legalAidPhone: "0800-000-0112" },
  Katsina: { disco: DISCO_KEDCO, energy: { lpg12kgNgn: 15900, dieselNgn: 1290, petrolNgn: 975 }, club: { name: "Katsina United", stadium: "Muhammadu Dikko Stadium" }, legalAidPhone: "0800-000-0112" },
  Kebbi: { disco: DISCO_KAEDCO, energy: { lpg12kgNgn: 16000, dieselNgn: 1300, petrolNgn: 980 }, club: { name: "Kebbi United", stadium: "Birnin Kebbi Stadium" }, legalAidPhone: "0800-000-0112" },
  Kogi: { disco: DISCO_AEDC, energy: { lpg12kgNgn: 15200, dieselNgn: 1240, petrolNgn: 950 }, club: { name: "Kogi United", stadium: "Confluence Stadium, Lokoja" }, legalAidPhone: "0800-000-0112" },
  Kwara: { disco: DISCO_IBEDC, energy: { lpg12kgNgn: 14900, dieselNgn: 1220, petrolNgn: 940 }, club: { name: "Kwara United", stadium: "Kwara State Stadium, Ilorin" }, legalAidPhone: "0800-000-0112" },
  Lagos: { disco: DISCO_LAGOS, energy: { lpg12kgNgn: 14200, dieselNgn: 1170, petrolNgn: 910 }, club: { name: "Ikorodu City / Sporting Lagos", stadium: "Mobolaji Johnson Arena, Onikan" }, legalAidPhone: "0800-000-0112" },
  Nasarawa: { disco: DISCO_AEDC, energy: { lpg12kgNgn: 15300, dieselNgn: 1250, petrolNgn: 955 }, club: { name: "Nasarawa United", stadium: "Lafia City Stadium" }, legalAidPhone: "0800-000-0112" },
  Niger: { disco: DISCO_AEDC, energy: { lpg12kgNgn: 15300, dieselNgn: 1250, petrolNgn: 955 }, club: { name: "Niger Tornadoes", stadium: "Bako Kontagora Stadium, Minna" }, legalAidPhone: "0800-000-0112" },
  Ogun: { disco: DISCO_IBEDC, energy: { lpg12kgNgn: 14400, dieselNgn: 1185, petrolNgn: 920 }, club: { name: "Remo Stars", stadium: "Remo Stars Stadium, Ikenne" }, legalAidPhone: "0800-000-0112" },
  Ondo: { disco: DISCO_BEDC, energy: { lpg12kgNgn: 14700, dieselNgn: 1210, petrolNgn: 935 }, club: { name: "Sunshine Stars", stadium: "Akure Township Stadium" }, legalAidPhone: "0800-000-0112" },
  Osun: { disco: DISCO_IBEDC, energy: { lpg12kgNgn: 14800, dieselNgn: 1215, petrolNgn: 935 }, club: { name: "Osun United", stadium: "Osogbo Township Stadium" }, legalAidPhone: "0800-000-0112" },
  Oyo: { disco: DISCO_IBEDC, energy: { lpg12kgNgn: 14600, dieselNgn: 1200, petrolNgn: 925 }, club: { name: "Shooting Stars (3SC)", stadium: "Lekan Salami Stadium, Ibadan" }, legalAidPhone: "0800-000-0112" },
  Plateau: { disco: DISCO_JED, energy: { lpg12kgNgn: 15400, dieselNgn: 1260, petrolNgn: 960 }, club: { name: "Plateau United", stadium: "New Jos Stadium" }, legalAidPhone: "0800-000-0112" },
  Rivers: { disco: DISCO_PHED, energy: { lpg12kgNgn: 14300, dieselNgn: 1175, petrolNgn: 920 }, club: { name: "Rivers United", stadium: "Adokiye Amiesimaka Stadium" }, legalAidPhone: "0800-000-0112" },
  Sokoto: { disco: DISCO_KAEDCO, energy: { lpg12kgNgn: 16100, dieselNgn: 1310, petrolNgn: 985 }, club: { name: "Sokoto United", stadium: "Giginya Memorial Stadium" }, legalAidPhone: "0800-000-0112" },
  Taraba: { disco: DISCO_YEDC, energy: { lpg12kgNgn: 16200, dieselNgn: 1320, petrolNgn: 990 }, club: { name: "Taraba FC", stadium: "Jolly Nyame Stadium, Jalingo" }, legalAidPhone: "0800-000-0112" },
  Yobe: { disco: DISCO_YEDC, energy: { lpg12kgNgn: 16400, dieselNgn: 1340, petrolNgn: 1000 }, club: { name: "Yobe Desert Stars", stadium: "August 27 Stadium, Damaturu" }, legalAidPhone: "0800-000-0112" },
  Zamfara: { disco: DISCO_KAEDCO, energy: { lpg12kgNgn: 16100, dieselNgn: 1310, petrolNgn: 985 }, club: { name: "Zamfara United", stadium: "Gusau Township Stadium" }, legalAidPhone: "0800-000-0112" },
};

export function lookupStateLocalDirectory(stateRaw?: string | null): StateLocalDirectoryMeta {
  const clean = (stateRaw || "").replace(/\s+state$/i, "").trim().toLowerCase();
  if (clean === "abuja" || clean === "fct" || clean === "fct abuja") {
    return STATE_DIR["FCT Abuja"];
  }
  const hit = Object.entries(STATE_DIR).find(([k]) => k.toLowerCase() === clean);
  return hit ? hit[1] : STATE_DIR["FCT Abuja"];
}

export function buildPostHarvestAdvisory(humidity: number | null, tempC: number | null, rainProb: number): string {
  if (rainProb >= 55 || (humidity !== null && humidity >= 85)) {
    return "High moisture/rain risk — store grains, garri & cassava under waterproof cover.";
  }
  if ((tempC ?? 28) >= 29 && (humidity ?? 60) < 70) {
    return "Dry warm sun window — ideal for open-air grain, cocoa & cassava drying.";
  }
  return "Balanced drying & cold-storage conditions for harvested produce today.";
}

const BORDER_MAP: Record<string, string[]> = {
  Lagos: ["Ogun", "Oyo"],
  Ogun: ["Lagos", "Oyo", "Ondo", "Osun"],
  Oyo: ["Ogun", "Osun", "Kwara"],
  Osun: ["Oyo", "Ogun", "Ondo", "Ekiti", "Kwara"],
  Ondo: ["Ogun", "Osun", "Ekiti", "Edo", "Kogi"],
  Ekiti: ["Osun", "Ondo", "Kwara", "Kogi"],
  Anambra: ["Delta", "Imo", "Enugu", "Kogi", "Rivers", "Abia"],
  Enugu: ["Anambra", "Ebonyi", "Benue", "Kogi", "Abia"],
  Imo: ["Anambra", "Abia", "Rivers"],
  Abia: ["Imo", "Anambra", "Enugu", "Ebonyi", "Rivers", "Akwa Ibom", "Cross River"],
  Ebonyi: ["Enugu", "Abia", "Benue", "Cross River"],
  Rivers: ["Bayelsa", "Delta", "Imo", "Abia", "Akwa Ibom"],
  Delta: ["Edo", "Anambra", "Bayelsa", "Rivers", "Ondo"],
  Edo: ["Delta", "Ondo", "Kogi", "Anambra"],
  "Akwa Ibom": ["Cross River", "Abia", "Rivers"],
  "Cross River": ["Akwa Ibom", "Abia", "Ebonyi", "Benue"],
  Bayelsa: ["Delta", "Rivers"],
  "FCT Abuja": ["Nasarawa", "Niger", "Kogi", "Kaduna"],
  Nasarawa: ["FCT Abuja", "Benue", "Plateau", "Kaduna", "Kogi"],
  Niger: ["FCT Abuja", "Kaduna", "Kebbi", "Zamfara", "Kwara", "Kogi"],
  Kogi: ["FCT Abuja", "Nasarawa", "Benue", "Enugu", "Anambra", "Edo", "Ondo", "Ekiti", "Kwara", "Niger"],
  Kwara: ["Niger", "Kogi", "Ekiti", "Osun", "Oyo"],
  Benue: ["Nasarawa", "Taraba", "Cross River", "Ebonyi", "Enugu", "Kogi"],
  Plateau: ["Nasarawa", "Kaduna", "Bauchi", "Taraba"],
  Kano: ["Jigawa", "Katsina", "Kaduna", "Bauchi"],
  Kaduna: ["Kano", "Katsina", "Zamfara", "Niger", "FCT Abuja", "Nasarawa", "Plateau", "Bauchi"],
  Katsina: ["Kano", "Jigawa", "Kaduna", "Zamfara"],
  Jigawa: ["Kano", "Katsina", "Bauchi", "Yobe"],
  Sokoto: ["Kebbi", "Zamfara"],
  Kebbi: ["Sokoto", "Zamfara", "Niger"],
  Zamfara: ["Sokoto", "Kebbi", "Niger", "Kaduna", "Katsina"],
  Borno: ["Yobe", "Gombe", "Adamawa"],
  Yobe: ["Borno", "Gombe", "Bauchi", "Jigawa"],
  Bauchi: ["Kano", "Jigawa", "Yobe", "Gombe", "Taraba", "Plateau", "Kaduna"],
  Gombe: ["Bauchi", "Yobe", "Borno", "Adamawa", "Taraba"],
  Adamawa: ["Borno", "Gombe", "Taraba"],
  Taraba: ["Adamawa", "Gombe", "Bauchi", "Plateau", "Nasarawa", "Benue"],
};

export interface BorderArbitrageRow {
  state: string;
  petrolDiff: number;
  lpgDiff: number;
  petrolNgn: number;
  lpg12kgNgn: number;
  dieselNgn: number;
}

export function getBorderStateArbitrage(stateRaw?: string | null): {
  currentState: string;
  current: StateLocalDirectoryMeta["energy"];
  neighbors: BorderArbitrageRow[];
} {
  const clean = (stateRaw || "").replace(/\s+state$/i, "").trim().toLowerCase();
  const matchedKey =
    clean === "abuja" || clean === "fct" || clean === "fct abuja"
      ? "FCT Abuja"
      : Object.keys(STATE_DIR).find((k) => k.toLowerCase() === clean) || "FCT Abuja";
  const current = STATE_DIR[matchedKey].energy;
  const neighborNames = (BORDER_MAP[matchedKey] || ["Ogun", "Nasarawa", "Delta"]).slice(0, 3);
  const neighbors = neighborNames
    .filter((n) => Boolean(STATE_DIR[n]))
    .map((n) => {
      const e = STATE_DIR[n].energy;
      return {
        state: n,
        petrolNgn: e.petrolNgn,
        lpg12kgNgn: e.lpg12kgNgn,
        dieselNgn: e.dieselNgn,
        petrolDiff: e.petrolNgn - current.petrolNgn,
        lpgDiff: e.lpg12kgNgn - current.lpg12kgNgn,
      };
    });
  return { currentState: matchedKey, current, neighbors };
}
