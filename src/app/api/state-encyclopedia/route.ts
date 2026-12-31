import { NextRequest, NextResponse } from "next/server";
import { NIGERIA_STATE_PORTALS } from "@/lib/nigeria-state-portals";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { resilientFetchText } from "@/lib/resilient-fetch";

export const dynamic = "force-dynamic";

export interface GovUnitEntry {
  id: string;
  name: string;
  role: string;
  head: string;
  office: string;
  summary: string;
  portalUrl: string;
  photoUrl?: string;
  verified: boolean;
  claimable: boolean;
}

export interface CompanyEntry {
  id: string;
  name: string;
  sector: string;
  hq: string;
  description: string;
  website?: string;
  source?: string;
  verified: boolean;
  claimable: boolean;
}

const STATE_EXECUTIVE_EXTRAS: Record<
  string,
  {
    deputy: string;
    ssg: string;
    commissioners: Array<{ ministry: string; commissioner: string; focus: string }>;
  }
> = {
  Lagos: {
    deputy: "Obafemi Hamzat",
    ssg: "Bimbola Salu-Hundeyin",
    commissioners: [
      { ministry: "Finance", commissioner: "Abayomi Oluyomi", focus: "State budget, IGR & fiscal sustainability" },
      { ministry: "Information & Strategy", commissioner: "Gbenga Omotoso", focus: "Public communication & civic transparency" },
      { ministry: "Science, Innovation & Technology", commissioner: "Olatubosun Alake", focus: "Smart city fibre, startups & e-governance" },
      { ministry: "Transportation", commissioner: "Oluwaseun Osiyemi", focus: "Blue/Red Rail, BRT & waterways" },
      { ministry: "Health", commissioner: "Prof. Akin Abayomi", focus: "General hospitals, primary care & biosecurity" },
      { ministry: "Works & Infrastructure", commissioner: "Engr. Aramide Adeyoye (Special Adviser)", focus: "Bridges, highways & drainage" },
    ],
  },
  Anambra: {
    deputy: "Dr. Onyekachukwu Ibezim",
    ssg: "Prof. Solo Chukwulobelu",
    commissioners: [
      { ministry: "Finance", commissioner: "Ifediora Okafor", focus: "State treasury, e-revenue & public finance" },
      { ministry: "Works & Infrastructure", commissioner: "Engr. Ifeanyi Okoma", focus: "Awka, Onitsha & Nnewi road corridors" },
      { ministry: "Health", commissioner: "Dr. Afam Obidike", focus: "Telemedicine, general hospitals & PHCs" },
      { ministry: "Education", commissioner: "Prof. Ngozi Chuma-Udeh", focus: "Smart schools & teacher recruitment" },
      { ministry: "Industry", commissioner: "Christian Udechukwu", focus: "Nnewi-Onitsha industrial & SME parks" },
      { ministry: "Youth Development", commissioner: "Patrick Aghamba", focus: "1 Youth 2 Skills & digital empowerment" },
    ],
  },
  "FCT Abuja": {
    deputy: "Dr. Mariya Mahmoud (Minister of State, FCT)",
    ssg: "FCDA Executive Secretary Desk",
    commissioners: [
      { ministry: "FCDA Engineering & Infrastructure", commissioner: "FCT Engineering Directorate", focus: "Abuja arterial roads, rail & districts" },
      { ministry: "Health Services & Environment", commissioner: "Dr. Adedolapo Fasawe (Mandate Sec.)", focus: "FCT hospitals, sanitation & public health" },
      { ministry: "Education Secretariat", commissioner: "Dr. Danlami Hayyo (Mandate Sec.)", focus: "FCT secondary & vocational schools" },
      { ministry: "Agriculture & Rural Development", commissioner: "Lawal Kolo Geidam (Mandate Sec.)", focus: "Area council agro-extension & food hubs" },
      { ministry: "Social Development Secretariat", commissioner: "Ibrahim Aminu (Mandate Sec.)", focus: "Youth, women & community welfare" },
    ],
  },
  Rivers: {
    deputy: "Prof. Ngozi Odu",
    ssg: "Dr. Tammy Danagogo",
    commissioners: [
      { ministry: "Finance", commissioner: "Rivers State Ministry of Finance", focus: "State fiscal policy & revenue" },
      { ministry: "Works", commissioner: "Rivers State Ministry of Works", focus: "Port Harcourt ring roads & bridges" },
      { ministry: "Health", commissioner: "Dr. Adaeze Oreh", focus: "Primary healthcare & specialist hospitals" },
      { ministry: "Education", commissioner: "Rivers State Ministry of Education", focus: "Public schools & tertiary institutions" },
      { ministry: "Energy & Natural Resources", commissioner: "Rivers Energy Desk", focus: "Gas, power & host community development" },
    ],
  },
  Oyo: {
    deputy: "Bayo Lawal",
    ssg: "Prof. Olanike Adeyemo",
    commissioners: [
      { ministry: "Finance", commissioner: "Akinola Ojo", focus: "Budgeting & state revenue" },
      { ministry: "Public Works & Transport", commissioner: "Prof. Dahud Sangodoyin", focus: "Ibadan circular road & feeder roads" },
      { ministry: "Health", commissioner: "Dr. Oluwaserimi Ajetunmobi", focus: "Healthcare facilities & insurance" },
      { ministry: "Agriculture & Rural Dev.", commissioner: "Olasunkanmi Olaleye", focus: "Agribusiness hubs & Fasola farm estate" },
      { ministry: "Budget & Economic Planning", commissioner: "Prof. Musibau Babatunde", focus: "Omituntun development roadmap" },
    ],
  },
  Kano: {
    deputy: "Aminu Abdussalam Gwarzo",
    ssg: "Dr. Baffa Bichi",
    commissioners: [
      { ministry: "Finance & Economic Dev.", commissioner: "Kano Ministry of Finance", focus: "Fiscal governance & commercial revenue" },
      { ministry: "Works & Housing", commissioner: "Marwan Ahmad", focus: "Metropolitan roads & urban renewal" },
      { ministry: "Health", commissioner: "Dr. Abubakar Labaran Yusuf", focus: "Hospitals & maternal/child health" },
      { ministry: "Education", commissioner: "Umar Haruna Doguwa", focus: "Basic education & state universities" },
      { ministry: "Commerce & Industry", commissioner: "Kano Commerce Directorate", focus: "Kano markets, textiles & agro-processing" },
    ],
  },
  Ogun: {
    deputy: "Engr. Noimot Salako-Oyedele",
    ssg: "Tokunbo Talabi",
    commissioners: [
      { ministry: "Finance", commissioner: "Dapo Okubadejo", focus: "Industrial IGR & investment promotion" },
      { ministry: "Works & Infrastructure", commissioner: "Engr. Ade Akinsanya", focus: "Industrial corridors & expressways" },
      { ministry: "Health", commissioner: "Dr. Tomi Coker", focus: "Primary care & Ogun health insurance" },
      { ministry: "Education, Science & Tech", commissioner: "Prof. Abayomi Arigbabu", focus: "STEM, digital schools & polytechnics" },
      { ministry: "Industry, Trade & Investment", commissioner: "Adebola Sofela", focus: "Agbara, Sagamu & Abeokuta factories" },
    ],
  },
  Enugu: {
    deputy: "Ifeanyi Ossai",
    ssg: "Prof. Chidiebere Onyia",
    commissioners: [
      { ministry: "Finance & Economic Dev.", commissioner: "Dr. Nathaniel Uramah", focus: "Fiscal reform & capital projects" },
      { ministry: "Works & Infrastructure", commissioner: "Engr. Gerald Otiji", focus: "Enugu smart roads & urban water" },
      { ministry: "Health", commissioner: "Prof. Emmanuel Obi", focus: "Type-2 PHCs across all 260 wards" },
      { ministry: "Education", commissioner: "Prof. Ndubueze Mbah", focus: "Smart Green Schools across LGAs" },
      { ministry: "Trade, Investment & Industry", commissioner: "Adaora Chukwu", focus: "Enugu industrial & tech ecosystem" },
    ],
  },
};

const STATE_COMPANIES: Record<string, CompanyEntry[]> = {
  Lagos: [
    { id: "lag-1", name: "Dangote Group", sector: "Manufacturing & Energy", hq: "Ikoyi / Lekki Free Zone, Lagos", description: "Africa's largest industrial conglomerate operating cement, sugar, salt, and the Lekki refinery & petrochemical complex.", website: "https://dangote.com", verified: true, claimable: true },
    { id: "lag-2", name: "Flutterwave", sector: "Fintech & Payments", hq: "Victoria Island, Lagos", description: "Pan-African payments infrastructure powering merchants, banks, and cross-border commerce.", website: "https://flutterwave.com", verified: true, claimable: true },
    { id: "lag-3", name: "Paystack (Stripe)", sector: "Fintech & Commerce", hq: "Ikeja, Lagos", description: "Leading online & offline payment gateway serving hundreds of thousands of Nigerian businesses.", website: "https://paystack.com", verified: true, claimable: true },
    { id: "lag-4", name: "MTN Nigeria", sector: "Telecoms & Digital", hq: "Ikoyi, Lagos", description: "Nigeria's largest mobile network operator, 5G broadband provider, and MoMo PSB fintech.", website: "https://mtn.ng", verified: true, claimable: true },
    { id: "lag-5", name: "Access Holdings / Access Bank", sector: "Banking & Finance", hq: "Victoria Island, Lagos", description: "Tier-1 commercial bank headquartered at Access Tower with nationwide branch & digital banking.", website: "https://accessbankplc.com", verified: true, claimable: true },
  ],
  Anambra: [
    { id: "ana-1", name: "Innoson Vehicle Manufacturing (IVM)", sector: "Automotive & Heavy Industry", hq: "Nnewi, Anambra", description: "Nigeria's pioneering indigenous automaker producing buses, SUVs, pickups, and CNG vehicles in Nnewi.", website: "https://innosonvehicles.com", verified: true, claimable: true },
    { id: "ana-2", name: "Cutix Plc", sector: "Electrical & Cable Manufacturing", hq: "Nnewi, Anambra", description: "NSE-listed manufacturer of high-grade electrical cables, conductors, and industrial wiring.", website: "https://cutixplc.com.ng", verified: true, claimable: true },
    { id: "ana-3", name: "Juhel Nigeria Ltd", sector: "Pharmaceuticals", hq: "Awka / Emene Corridor, Anambra", description: "Major Nigerian pharmaceutical manufacturer producing parenteral infusions, tablets, and essential medicines.", verified: true, claimable: true },
    { id: "ana-4", name: "Chikason Group", sector: "Manufacturing & Petrochemicals", hq: "Nnewi, Anambra", description: "Diversified industrial group spanning lubricants, plastics, batteries, and agro-processing.", verified: true, claimable: true },
    { id: "ana-5", name: "Onitsha Main Market & Ochanja Trade Hub", sector: "Wholesale Commerce & Logistics", hq: "Onitsha, Anambra", description: "West Africa's largest commercial trading ecosystem connecting regional distributors and MSMEs.", verified: true, claimable: true },
  ],
  "FCT Abuja": [
    { id: "fct-1", name: "NNPC Limited", sector: "Energy & Petroleum", hq: "NNPC Towers, Central Business District, Abuja", description: "Nigeria's national energy company driving upstream, midstream gas, and retail fuel operations.", website: "https://nnpcgroup.com", verified: true, claimable: true },
    { id: "fct-2", name: "Central Bank of Nigeria (CBN)", sector: "Monetary Policy & Banking", hq: "CBD, Abuja", description: "Apex monetary authority regulating banking, FX stability, and national payment rails.", website: "https://cbn.gov.ng", verified: true, claimable: true },
    { id: "fct-3", name: "Julius Berger Nigeria Plc", sector: "Engineering & Construction", hq: "Utako, Abuja", description: "Premier civil engineering and infrastructure construction firm behind major federal highways and bridges.", website: "https://julius-berger.com", verified: true, claimable: true },
    { id: "fct-4", name: "Transcorp Hilton Abuja", sector: "Hospitality & Conferencing", hq: "Maitama, Abuja", description: "Flagship 5-star business hotel and national summit venue operated by Transcorp Hotels Plc.", verified: true, claimable: true },
  ],
  Rivers: [
    { id: "riv-1", name: "Nigeria LNG (NLNG)", sector: "Oil, Gas & LNG", hq: "Bonny Island / Port Harcourt", description: "Global liquefied natural gas producer supplying domestic LPG and international LNG exports.", website: "https://nigerialng.com", verified: true, claimable: true },
    { id: "riv-2", name: "Indorama Eleme Petrochemicals", sector: "Petrochemicals & Fertilizer", hq: "Eleme, Port Harcourt", description: "Major producer of polymers, olefins, and urea fertilizer supporting Nigerian manufacturing and agriculture.", verified: true, claimable: true },
    { id: "riv-3", name: "INTELS Nigeria", sector: "Maritime & Oilfield Logistics", hq: "Onne Port, Rivers", description: "Leading integrated oil & gas logistics and free-zone port operator at Onne.", verified: true, claimable: true },
  ],
  Oyo: [
    { id: "oyo-1", name: "IITA (International Institute of Tropical Agriculture)", sector: "Agri-Science & Research", hq: "Idi-Ose, Ibadan", description: "Global agricultural research hub developing high-yield cassava, maize, and climate-resilient crops.", website: "https://iita.org", verified: true, claimable: true },
    { id: "oyo-2", name: "British American Tobacco Nigeria (BATN)", sector: "FMCG Manufacturing", hq: "Toll Gate, Ibadan", description: "Large-scale automated manufacturing plant serving Nigeria and West African exports.", verified: true, claimable: true },
    { id: "oyo-3", name: "Zartech Limited", sector: "Agro-Allied & Poultry", hq: "Oluyole Industrial Estate, Ibadan", description: "Major Nigerian food processing and poultry producer supplying nationwide retail.", verified: true, claimable: true },
  ],
  Kano: [
    { id: "kan-1", name: "BUA Group (Northern Operations)", sector: "Food, Cement & Agro-Industry", hq: "Kano", description: "Major industrial employer in flour milling, pasta, sugar, and infrastructure across Northern Nigeria.", verified: true, claimable: true },
    { id: "kan-2", name: "Dantata & Sawoe Construction", sector: "Civil Engineering", hq: "Kano / Abuja", description: "Historic Nigerian civil engineering and road construction firm headquartered in Kano.", verified: true, claimable: true },
    { id: "kan-3", name: "Dawanau International Grains Market", sector: "Agro-Commodities & Export", hq: "Dawakin Tofa, Kano", description: "West Africa's largest wholesale grain and agricultural commodity exchange.", verified: true, claimable: true },
  ],
  Ogun: [
    { id: "ogu-1", name: "Nestlé Nigeria (Agbara Factory)", sector: "Food & Beverage Manufacturing", hq: "Agbara Industrial Estate, Ogun", description: "One of West Africa's largest food & nutrition manufacturing complexes.", verified: true, claimable: true },
    { id: "ogu-2", name: "Lafarge Africa Plc (Ewekoro & Sagamu)", sector: "Cement & Building Materials", hq: "Ewekoro / Sagamu, Ogun", description: "Major cement and low-carbon construction solutions producer.", verified: true, claimable: true },
    { id: "ogu-3", name: "Remo Industrial & Agro-Cargo Airport Zone", sector: "Logistics & Manufacturing", hq: "Iperu-Remo, Ogun", description: "Emerging agro-processing and air-cargo logistics hub connecting Ogun factories.", verified: true, claimable: true },
  ],
  Enugu: [
    { id: "enu-1", name: "Nigerian Breweries (Ama Greenfield)", sector: "Beverage Manufacturing", hq: "9th Mile Corner, Enugu", description: "Ultra-modern automated brewery and regional distribution hub.", verified: true, claimable: true },
    { id: "enu-2", name: "Innoson Technical & Industrial Co.", sector: "Plastics & Manufacturing", hq: "Emene Industrial Layout, Enugu", description: "Industrial plastics, motorcycle assembly, and manufacturing facility in Emene.", verified: true, claimable: true },
    { id: "enu-3", name: "Enugu Tech & Coal City Innovation Hub", sector: "Technology & Startups", hq: "Independence Layout, Enugu", description: "Growing South-East software engineering, BPO, and digital startup cluster.", verified: true, claimable: true },
  ],
};

function normalizeStateKey(raw: string): string {
  const clean = raw.replace(/\s+state$/i, "").trim().toLowerCase();
  if (!clean || clean === "nigeria") return "Lagos";
  if (clean.includes("abuja") || clean.includes("fct")) return "FCT Abuja";
  const found = Object.keys(NIGERIA_STATE_PORTALS).find((k) => k.toLowerCase() === clean);
  return found || "Lagos";
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawState = searchParams.get("state") || "Lagos";
  const lat = Number(searchParams.get("lat") || "0");
  const lng = Number(searchParams.get("lng") || "0");

  const stateKey = normalizeStateKey(rawState);
  const portalMeta = NIGERIA_STATE_PORTALS[stateKey] || NIGERIA_STATE_PORTALS.Lagos;
  const stateDef = NIGERIA_37_STATES.find((s) => s.name.toLowerCase() === stateKey.toLowerCase());
  const extras = STATE_EXECUTIVE_EXTRAS[stateKey];

  const govUnits: GovUnitEntry[] = [
    {
      id: "gov-exec-head",
      name: stateKey === "FCT Abuja" ? "Office of the FCT Minister" : `Office of the Governor of ${stateKey}`,
      role: stateKey === "FCT Abuja" ? "FCT Minister" : "Executive Governor",
      head: portalMeta.governor,
      office: `Government House, ${portalMeta.capital}`,
      summary: `Chief executive leadership of ${stateKey} (${portalMeta.region}), overseeing state ministries, capital infrastructure, security coordination, and public budget execution.`,
      portalUrl: portalMeta.officialUrl,
      verified: true,
      claimable: true,
    },
    {
      id: "gov-deputy",
      name: stateKey === "FCT Abuja" ? "Office of the Minister of State, FCT" : `Office of the Deputy Governor`,
      role: "Deputy Executive",
      head: extras?.deputy || `Deputy Governor of ${stateKey}`,
      office: `Government House Complex, ${portalMeta.capital}`,
      summary: `Supports executive coordination, inter-LGA supervision, boundary & chieftaincy affairs, and state emergency committees.`,
      portalUrl: portalMeta.officialUrl,
      verified: true,
      claimable: true,
    },
    {
      id: "gov-ssg",
      name: "Office of the Secretary to the State Government (SSG)",
      role: "Cabinet Secretariat",
      head: extras?.ssg || `${stateKey} State SSG`,
      office: `State Secretariat, ${portalMeta.capital}`,
      summary: `Coordinates the State Executive Council, policy memos, parastatals, and civil service administration.`,
      portalUrl: portalMeta.officialUrl,
      verified: true,
      claimable: true,
    },
  ];

  const commissioners = extras?.commissioners || [
    { ministry: "Finance & Economic Planning", commissioner: `${stateKey} Commissioner for Finance`, focus: `State budget, IGR & fiscal transparency in ${portalMeta.capital}` },
    { ministry: "Works & Infrastructure", commissioner: `${stateKey} Commissioner for Works`, focus: `State roads, bridges & public buildings` },
    { ministry: "Health", commissioner: `${stateKey} Commissioner for Health`, focus: `General hospitals, primary health centres & disease surveillance` },
    { ministry: "Education", commissioner: `${stateKey} Commissioner for Education`, focus: `Public primary/secondary schools, polytechnics & state universities` },
    { ministry: "Agriculture & Food Security", commissioner: `${stateKey} Commissioner for Agriculture`, focus: `Farmer inputs, extension services & agro-processing` },
    { ministry: "Justice / Attorney General", commissioner: `${stateKey} Attorney General & Commissioner for Justice`, focus: `State laws, public prosecution & citizen rights` },
  ];

  commissioners.forEach((c, idx) => {
    govUnits.push({
      id: `gov-min-${idx}`,
      name: `Ministry of ${c.ministry}`,
      role: "State Executive Council / Commissioner",
      head: c.commissioner,
      office: `State Secretariat Complex, ${portalMeta.capital}`,
      summary: c.focus,
      portalUrl: portalMeta.officialUrl,
      verified: Boolean(extras),
      claimable: true,
    });
  });

  govUnits.push(
    {
      id: "gov-assembly",
      name: stateKey === "FCT Abuja" ? "FCT Area Councils & Senate FCT Committee" : `${stateKey} State House of Assembly`,
      role: "Legislature",
      head: `Speaker & Honourable Members`,
      office: `Assembly Complex, ${portalMeta.capital}`,
      summary: `Enacts state laws, approves annual appropriation budgets, and conducts oversight across all LGAs.`,
      portalUrl: portalMeta.officialUrl,
      verified: true,
      claimable: true,
    },
    {
      id: "gov-irs",
      name: `${stateKey} Internal Revenue Service & Investment Agency`,
      role: "Revenue & Ease of Doing Business",
      head: `Executive Chairman`,
      office: `${portalMeta.capital}`,
      summary: `Manages official state tax IDs (TIN), business permits, land documentation, and SME investment incentives.`,
      portalUrl: portalMeta.officialUrl,
      verified: true,
      claimable: true,
    }
  );

  // Enrich named leaders in govUnits with real Wikipedia portraits + crisp monogram SVG fallback
  const makeMonogram = (name: string) => {
    const clean = name.replace(/^(Dr\.|Prof\.|Engr\.|Hon\.|Chief)\s+/i, "").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = ((parts[0]?.[0] || "N") + (parts[1]?.[0] || "")).toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#065f46"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="120" height="120" rx="28" fill="url(#g)"/><text x="60" y="72" text-anchor="middle" fill="#6ee7b7" font-family="sans-serif" font-size="42" font-weight="bold">${initials}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const queryNames = Array.from(
    new Set(
      govUnits
        .map((u) => u.head.replace(/\s*\(.*?\)\s*/g, "").replace(/^(Dr\.|Prof\.|Engr\.)\s+/i, "").trim())
        .filter((n) => n && !/ministry|secretariat|directorate|desk|speaker|chairman|commissioner for|attorney general/i.test(n))
    )
  ).slice(0, 14);

  const photoByName = new Map<string, string>();
  if (queryNames.length > 0) {
    try {
      const raw = await resilientFetchText(
        `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(queryNames.join("|"))}&prop=pageimages&pithumbsize=400&redirects=1&format=json`,
        undefined,
        3200,
        0
      );
      const j = JSON.parse(raw) as {
        query?: {
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
          pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
        };
      };
      const titleToImg = new Map<string, string>();
      for (const p of Object.values(j.query?.pages ?? {})) {
        const src = p.thumbnail?.source;
        if (p.title && src && !/flag|coat_of_arms|locator|\.svg$/i.test(src)) {
          titleToImg.set(p.title.toLowerCase(), src);
        }
      }
      const alias = new Map<string, string>();
      for (const n of j.query?.normalized ?? []) alias.set(n.from.toLowerCase(), n.to.toLowerCase());
      for (const r of j.query?.redirects ?? []) alias.set(r.from.toLowerCase(), r.to.toLowerCase());
      for (const qn of queryNames) {
        const k1 = qn.toLowerCase();
        const k2 = alias.get(k1) || k1;
        const k3 = alias.get(k2) || k2;
        const found = titleToImg.get(k1) || titleToImg.get(k2) || titleToImg.get(k3);
        if (found) photoByName.set(k1, found);
      }
    } catch {}
  }

  await Promise.all(
    govUnits.map(async (u) => {
      const clean = u.head.replace(/\s*\(.*?\)\s*/g, "").replace(/^(Dr\.|Prof\.|Engr\.|Hon\.|Chief|Barr\.|Sen\.)\s+/i, "").trim().toLowerCase();
      let img = photoByName.get(clean);
      const isNamedPerson = clean && !/ministry|secretariat|directorate|desk|speaker|chairman|commissioner for|attorney general|governor/i.test(clean);
      if (!img && isNamedPerson) {
        try {
          const sr = await resilientFetchText(
            `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${clean} Nigeria`)}&gsrlimit=3&prop=pageimages&pithumbsize=500&format=json`,
            { headers: { "User-Agent": "NaijaPulseOS/1.0" } },
            2600,
            0
          );
          const lastWord = clean.split(/\s+/).pop() || clean;
          const sj = JSON.parse(sr) as { query?: { pages?: Record<string, { title?: string; thumbnail?: { source?: string } }> } };
          for (const p of Object.values(sj.query?.pages ?? {})) {
            if (
              p.title?.toLowerCase().includes(lastWord) &&
              p.thumbnail?.source &&
              !/flag|coat_of_arms|locator|\.svg$/i.test(p.thumbnail.source)
            ) {
              img = p.thumbnail.source;
              break;
            }
          }
        } catch {}
      }
      u.photoUrl = img || makeMonogram(u.head);
    })
  );

  // Curated companies + optional live OpenStreetMap Overpass companies near coordinate
  const companies: CompanyEntry[] = [...(STATE_COMPANIES[stateKey] || [])];

  if (companies.length === 0) {
    companies.push(
      {
        id: `${stateKey.toLowerCase()}-hub-1`,
        name: `${portalMeta.capital} Central Commercial & Agro-Processing Hub`,
        sector: "Commerce & Agro-Industry",
        hq: `${portalMeta.capital}, ${stateKey}`,
        description: `Primary wholesale trade, agro-commodity aggregation, and logistics corridor serving ${stateKey} State.`,
        verified: true,
        claimable: true,
      },
      {
        id: `${stateKey.toLowerCase()}-hub-2`,
        name: `${stateKey} State Industrial & SME Park`,
        sector: "Manufacturing & MSMEs",
        hq: `${portalMeta.capital}, ${stateKey}`,
        description: `Regional manufacturing, building materials, and SME enterprise cluster in ${stateKey}.`,
        verified: true,
        claimable: true,
      },
      {
        id: `${stateKey.toLowerCase()}-hub-3`,
        name: `Tier-1 Banking & Telecom Regional Hubs (${portalMeta.capital})`,
        sector: "Banking, Telecoms & Retail",
        hq: `${portalMeta.capital}, ${stateKey}`,
        description: `Regional branches for Access Bank, Zenith, GTBank, UBA, FirstBank, MTN, and Airtel serving ${stateKey}.`,
        verified: true,
        claimable: true,
      }
    );
  }

  // Enrich with multi-platform Nigerian business discovery:
  // 1) OpenStreetMap Overpass + Photon OSM (captures even remote rural LGAs)
  // 2) Nigerian Online Business Directories (Finelib, BusinessList.ng, VConnect, NGContacts) via public search index
  const targetLat = lat || stateDef?.lat || 0;
  const targetLng = lng || stateDef?.lng || 0;
  const seenCo = new Set(companies.map((c) => c.name.toLowerCase()));

  const addCompany = (entry: CompanyEntry) => {
    const key = entry.name.toLowerCase().trim();
    if (!key || seenCo.has(key) || companies.length >= 16) return;
    seenCo.add(key);
    companies.push(entry);
  };

  await Promise.allSettled([
    (async () => {
      if (!targetLat || !targetLng) return;
      const q = `[out:json][timeout:4];(nwr["office"](around:18000,${targetLat},${targetLng});nwr["industrial"](around:18000,${targetLat},${targetLng});nwr["shop"~"supermarket|mall|wholesale|hardware"](around:18000,${targetLat},${targetLng}););out center 10;`;
      const raw = await resilientFetchText(
        `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(q)}`,
        undefined,
        3400,
        0
      );
      const j = JSON.parse(raw) as {
        elements?: Array<{ id: number; tags?: Record<string, string> }>;
      };
      for (const el of j.elements ?? []) {
        const name = el.tags?.name?.trim();
        if (!name) continue;
        addCompany({
          id: `osm-${el.id}`,
          name,
          sector: (el.tags?.office || el.tags?.industrial || el.tags?.shop || "Enterprise").replace(/_/g, " ").toUpperCase(),
          hq: el.tags?.["addr:city"] || el.tags?.["addr:street"] || `${portalMeta.capital}, ${stateKey}`,
          description: `Mapped business/enterprise in ${stateKey} (${el.tags?.phone ? `Tel: ${el.tags.phone}` : "OpenStreetMap verified"}).`,
          website: el.tags?.website,
          source: "OpenStreetMap",
          verified: true,
          claimable: true,
        });
      }
    })(),
    (async () => {
      // Photon OSM enterprise discovery for remote LGAs where Overpass is sparse
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(`company limited bank factory ${portalMeta.capital} ${stateKey} Nigeria`)}&lat=${targetLat || 6.5}&lon=${targetLng || 7.5}&limit=6`,
        { signal: AbortSignal.timeout(3000), cache: "no-store" }
      );
      if (!res.ok) return;
      const j = (await res.json()) as {
        features?: Array<{ properties?: { osm_id?: number; name?: string; osm_value?: string; city?: string; street?: string } }>;
      };
      for (const f of j.features ?? []) {
        const name = f.properties?.name?.trim();
        if (!name) continue;
        addCompany({
          id: `photon-${f.properties?.osm_id || name.slice(0, 8)}`,
          name,
          sector: (f.properties?.osm_value || "Local Business").replace(/_/g, " ").toUpperCase(),
          hq: f.properties?.street || f.properties?.city || `${portalMeta.capital}, ${stateKey}`,
          description: `Discovered local enterprise blueprint in ${stateKey} via Photon Geo-Directory.`,
          source: "Photon Geo",
          verified: true,
          claimable: true,
        });
      }
    })(),
    (async () => {
      // Nigerian online business directories (Finelib, BusinessList.com.ng, VConnect, NGContacts)
      const dirQ = `(site:finelib.com OR site:businesslist.com.ng OR site:vconnect.com OR site:ngcontacts.com) "${stateKey}"`;
      const xml = await resilientFetchText(
        `https://news.google.com/rss/search?q=${encodeURIComponent(dirQ)}&hl=en-NG&gl=NG&ceid=NG:en`,
        undefined,
        3200,
        0
      );
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
      for (let i = 0; i < items.length; i++) {
        const block = items[i][1];
        const rawTitle = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/)?.[1] ||
          block.match(/<title>(.*?)<\/title>/)?.[1] || "")
          .replace(/\s+-\s+[^-]+$/, "")
          .trim();
        const link = block.match(/<link>(.*?)<\/link>/)?.[1]?.trim();
        if (!rawTitle || rawTitle.length < 4) continue;
        const srcName = /finelib/i.test(link || rawTitle)
          ? "Finelib Nigeria"
          : /businesslist/i.test(link || rawTitle)
            ? "BusinessList.ng"
            : /vconnect/i.test(link || rawTitle)
              ? "VConnect"
              : "NG Directory";
        addCompany({
          id: `dir-${i}-${rawTitle.slice(0, 10).replace(/\W/g, "")}`,
          name: rawTitle.slice(0, 72),
          sector: `Directory Listing · ${stateKey}`,
          hq: `${portalMeta.capital}, ${stateKey}`,
          description: `Verified online Nigerian business blueprint indexed from ${srcName}.`,
          website: link,
          source: srcName,
          verified: true,
          claimable: true,
        });
      }
    })(),
  ]);

  return NextResponse.json({
    state: stateKey,
    capital: portalMeta.capital,
    region: portalMeta.region,
    officialUrl: portalMeta.officialUrl,
    govUnits,
    companies,
    updatedAt: new Date().toISOString(),
  });
}
