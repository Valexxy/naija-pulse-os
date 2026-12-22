import { CityNode, CorridorArc, HeatmapCell } from "./types";

export const NIGERIA_AND_DIASPORA_NODES: CityNode[] = [
  {
    id: "lagos",
    name: "Lagos",
    region: "NIGERIA",
    lat: 6.5244,
    lng: 3.3792,
    tag: "TECH + ALTÉ + HUSTLE HQ",
    vibeEn: "Yaba tech sprints, Lekki pop-ups, Mainland street-hop velocity",
    vibePidgin: "Yaba tech boys dey ship, Lekki soft life + Mainland gbedu dey choke",
    pulseScore: 98,
    color: "#10b981",
    streetZones: [
      {
        hood: "Yaba / UNILAG",
        alertEn: "Co-working hubs & campus AI meetups active; Herbert Macaulay moving steady",
        alertPidgin: "Yaba tech hubs full, UNILAG devs dey ship; Herbert Macaulay road dey flow",
        heat: "HIGH",
        tag: "TECH HUB",
      },
      {
        hood: "Lekki–Epe / VI",
        alertEn: "Toll/chevron corridor heavy at rush hour; weekend rave & creator pop-ups",
        alertPidgin: "Lekki expressway tight small for evening; Island pop-ups & soft life loud",
        heat: "HIGH",
        tag: "TRAFFIC + WAVE",
      },
      {
        hood: "Ikeja / Computer Village",
        alertEn: "Gadget & USD/USDT P2P street liquidity brisk; solar inverter demand high",
        alertPidgin: "Computer Village market hot—laptops, iPhones & solar deals dey move fast",
        heat: "MEDIUM",
        tag: "STREET ECON",
      },
    ],
  },
  {
    id: "abuja",
    name: "Abuja",
    region: "NIGERIA",
    lat: 9.0765,
    lng: 7.3986,
    tag: "POLICY + CREATIVE OPS",
    vibeEn: "CBN macro signals, Wuse II remote hubs & weekend rooftop wave",
    vibePidgin: "Abuja quiet money, CBN gist & Wuse II tech chill spots",
    pulseScore: 91,
    color: "#06b6d4",
    streetZones: [
      {
        hood: "Wuse II / Maitama",
        alertEn: "Remote founders & digital nomads active; smooth road & fiber uptime",
        alertPidgin: "Wuse II lounges & co-work spaces clean—fiber network dey steady",
        heat: "HIGH",
        tag: "REMOTE OPS",
      },
      {
        hood: "CBD / CBN Zone",
        alertEn: "Monetary policy & FX circular watch active",
        alertPidgin: "Eye dey on CBN HQ for any new dollar or bank alert",
        heat: "MEDIUM",
        tag: "FX WATCH",
      },
    ],
  },
  {
    id: "ph",
    name: "Port Harcourt",
    region: "NIGERIA",
    lat: 4.8156,
    lng: 7.0498,
    tag: "ENERGY + STREET CULTURE",
    vibeEn: "Energy corridor telemetry, PH rap underground & nightlife pulse",
    vibePidgin: "PH city boys no dey carry last, energy + raw street bars",
    pulseScore: 84,
    color: "#f59e0b",
    streetZones: [
      {
        hood: "GRA Phase 2",
        alertEn: "Nightlife, studio sessions & remote creator collectives buzzing",
        alertPidgin: "New GRA studios & nightlife dey bubble—PH sound dey rise",
        heat: "HIGH",
        tag: "CULTURE",
      },
      {
        hood: "Choba / UNIPORT",
        alertEn: "Campus tech clubs & street-hop freestyles trending locally",
        alertPidgin: "UNIPORT students dey drop freestyle & tech hackathon updates",
        heat: "MEDIUM",
        tag: "CAMPUS",
      },
    ],
  },
  {
    id: "benin",
    name: "Benin City",
    region: "NIGERIA",
    lat: 6.335,
    lng: 5.6037,
    tag: "STREET-HOP ENGINE",
    vibeEn: "High-velocity street-hop exports & viral TikTok sound origin",
    vibePidgin: "Benin sound factory—every two days new TikTok anthem dey drop",
    pulseScore: 87,
    color: "#8b5cf6",
    streetZones: [
      {
        hood: "Ring Road / Ugbowo",
        alertEn: "UNIBEN creator wave + viral TikTok street-hop audio clips surging",
        alertPidgin: "Ugbowo to Ring Road—new TikTok sound & street comedy dey scatter everywhere",
        heat: "HIGH",
        tag: "VIRAL AUDIO",
      },
    ],
  },
  {
    id: "enugu",
    name: "Enugu",
    region: "NIGERIA",
    lat: 6.4584,
    lng: 7.5464,
    tag: "CAMPUS + INDIE DEV",
    vibeEn: "UNN/ESUT builders, remote design freelancers & clean solar uptime",
    vibePidgin: "042 designers & devs dey cash out steady on remote gigs",
    pulseScore: 79,
    color: "#10b981",
    streetZones: [
      {
        hood: "Independence Layout / 042",
        alertEn: "High concentration of remote UI/UX & Web3 builders working WAT hours",
        alertPidgin: "042 devs & UI/UX guys dey lock in dollar contracts quiet-quiet",
        heat: "MEDIUM",
        tag: "INDIE DEVS",
      },
    ],
  },
  {
    id: "ibadan",
    name: "Ibadan",
    region: "NIGERIA",
    lat: 7.3775,
    lng: 3.947,
    tag: "UI CAMPUS + REMOTE HUB",
    vibeEn: "Low-burn remote-work sanctuary & massive UI student creator wave",
    vibePidgin: "Ibadan low rent + high-speed remote hustle—smart Gen Z meta",
    pulseScore: 82,
    color: "#06b6d4",
    streetZones: [
      {
        hood: "Bodija / UI Axis",
        alertEn: "Cost-of-living arbitrage meta: Lagos remote pay, Ibadan rent",
        alertPidgin: "Bodija & UI axis—earn Lagos/USD money, pay Ibadan rent. Smart move!",
        heat: "HIGH",
        tag: "REMOTE META",
      },
    ],
  },
  {
    id: "kano",
    name: "Kano",
    region: "NIGERIA",
    lat: 12.0022,
    lng: 8.592,
    tag: "NORTHERN TRADE + SOLAR",
    vibeEn: "Northern commerce pulse, high solar yield & mobile fintech surge",
    vibePidgin: "Kano market hustle sharp, solar power steady wella",
    pulseScore: 76,
    color: "#f59e0b",
    streetZones: [
      {
        hood: "Sabon Gari / Nassarawa",
        alertEn: "Peak solar irradiance zone + mobile POS/fintech agent density",
        alertPidgin: "Sun power dey peak here—solar + mobile money agents dey run 24/7",
        heat: "MEDIUM",
        tag: "SOLAR + TRADE",
      },
    ],
  },
  {
    id: "london",
    name: "London",
    region: "DIASPORA",
    lat: 51.5072,
    lng: -0.1276,
    tag: "DIASPORA BRIDGE UK",
    vibeEn: "South London Naija sound crossover, GBP remittance & tech links",
    vibePidgin: "Peckham to Lagos direct line—pounds remittance & Afrobeats linkup",
    pulseScore: 93,
    color: "#8b5cf6",
    streetZones: [
      {
        hood: "Peckham / Canary Wharf",
        alertEn: "UK-Naija music crossover & fintech remittance corridor peaking",
        alertPidgin: "Peckham & Wharf—GBP alert & Afrobeats crossover dey trend",
        heat: "HIGH",
        tag: "DIASPORA UK",
      },
    ],
  },
  {
    id: "toronto",
    name: "Toronto",
    region: "DIASPORA",
    lat: 43.6532,
    lng: -79.3832,
    tag: "JAPA TECH CORRIDOR",
    vibeEn: "Growing Naija dev/founder diaspora & CAD FX corridor",
    vibePidgin: "Toronto Naija squad full everywhere—tech jobs & CAD alert",
    pulseScore: 85,
    color: "#06b6d4",
    streetZones: [
      {
        hood: "Downtown / Brampton",
        alertEn: "Naija tech diaspora meetups & CAD remittance flow active",
        alertPidgin: "Toronto Naija techies dey link up & send CAD home",
        heat: "MEDIUM",
        tag: "DIASPORA CA",
      },
    ],
  },
  {
    id: "houston",
    name: "Houston",
    region: "DIASPORA",
    lat: 29.7604,
    lng: -95.3698,
    tag: "US DIASPORA HUB",
    vibeEn: "High-volume US-Naija community, remote contracts & culture festivals",
    vibePidgin: "H-Town Naija community heavy—USD contracts & weekend suya spots",
    pulseScore: 86,
    color: "#10b981",
    streetZones: [
      {
        hood: "Alief / Galleria",
        alertEn: "Major US-Naija cultural & business corridor",
        alertPidgin: "H-Town Naija community loud—suya, Afrobeats & USD biz",
        heat: "MEDIUM",
        tag: "DIASPORA US",
      },
    ],
  },
  {
    id: "atlanta",
    name: "Atlanta",
    region: "DIASPORA",
    lat: 33.749,
    lng: -84.388,
    tag: "MUSIC + CREATOR LINK",
    vibeEn: "Afrobeats x US rap collabs, creator economy & live tour telemetry",
    vibePidgin: "ATL x Lagos studio sessions dey cook global bangers",
    pulseScore: 88,
    color: "#8b5cf6",
    streetZones: [
      {
        hood: "Midtown / Buckhead",
        alertEn: "Afrobeats x US trap/rap studio sessions & tour drops",
        alertPidgin: "ATL studios dey cook global Afrobeats collabs",
        heat: "HIGH",
        tag: "MUSIC LINK",
      },
    ],
  },
];

export const CORRIDOR_ARCS: CorridorArc[] = [
  {
    id: "lagos-london",
    from: "Lagos",
    to: "London",
    startLat: 6.5244,
    startLng: 3.3792,
    endLat: 51.5072,
    endLng: -0.1276,
    category: "WAVE",
    label: "Lagos -> South London Sound & GBP Link",
    color: "#8b5cf6",
  },
  {
    id: "lagos-toronto",
    from: "Lagos",
    to: "Toronto",
    startLat: 6.5244,
    startLng: 3.3792,
    endLat: 43.6532,
    endLng: -79.3832,
    category: "HUSTLE",
    label: "Remote Engineering & Japa Talent Flow",
    color: "#10b981",
  },
  {
    id: "houston-lagos",
    from: "Houston",
    to: "Lagos",
    startLat: 29.7604,
    startLng: -95.3698,
    endLat: 6.5244,
    endLng: 3.3792,
    category: "FX",
    label: "USD Remittance & Freelance Payouts",
    color: "#06b6d4",
  },
  {
    id: "benin-atlanta",
    from: "Benin City",
    to: "Atlanta",
    startLat: 6.335,
    startLng: 5.6037,
    endLat: 33.749,
    endLng: -84.388,
    category: "WAVE",
    label: "Street-Hop -> ATL Viral Sound Jump",
    color: "#8b5cf6",
  },
  {
    id: "abuja-london",
    from: "Abuja",
    to: "London",
    startLat: 9.0765,
    startLng: 7.3986,
    endLat: 51.5072,
    endLng: -0.1276,
    category: "GIST",
    label: "Policy & X Diaspora Discourse",
    color: "#f59e0b",
  },
  {
    id: "enugu-toronto",
    from: "Enugu",
    to: "Toronto",
    startLat: 6.4584,
    startLng: 7.5464,
    endLat: 43.6532,
    endLng: -79.3832,
    category: "HUSTLE",
    label: "042 Design & Dev Remote Placements",
    color: "#10b981",
  },
  {
    id: "ibadan-lagos",
    from: "Ibadan",
    to: "Lagos",
    startLat: 7.3775,
    startLng: 3.947,
    endLat: 6.5244,
    endLng: 3.3792,
    category: "GIST",
    label: "SW Campus & Creator Sync",
    color: "#06b6d4",
  },
  {
    id: "ph-houston",
    from: "Port Harcourt",
    to: "Houston",
    startLat: 4.8156,
    startLng: 7.0498,
    endLat: 29.7604,
    endLng: -95.3698,
    category: "FX",
    label: "Energy & Cross-Border Capital",
    color: "#f59e0b",
  },
];

export function buildInitialHeatmap(): HeatmapCell[] {
  const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const cats: Array<HeatmapCell["category"]> = ["GIST", "FX", "HUSTLE", "WAVE"];
  const cells: HeatmapCell[] = [];
  for (let d = 0; d < days.length; d++) {
    for (let slot = 0; slot < 12; slot++) {
      const peakBoost = slot >= 8 || (slot >= 3 && slot <= 5) ? 2 : 0;
      const intensity = ((d * 5 + slot * 3 + peakBoost) % 5) as number;
      cells.push({
        day: days[d],
        slot,
        intensity,
        category: cats[(d + slot) % cats.length],
      });
    }
  }
  return cells;
}

export function findNearestCity(lat: number, lng: number): CityNode {
  let best = NIGERIA_AND_DIASPORA_NODES[0];
  let bestDist = Infinity;
  for (const node of NIGERIA_AND_DIASPORA_NODES) {
    const dLat = node.lat - lat;
    const dLng = node.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      best = node;
    }
  }
  return best;
}
