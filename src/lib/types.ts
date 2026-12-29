export type OpsLens = "ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE";
export type LangMode = "EN" | "PIDGIN" | "HAUSA" | "YORUBA" | "IGBO";

export type AgentId =
  | "INGEST-CORE"
  | "GIST-HUNTER"
  | "FX-ORACLE"
  | "AIRSPACE-OPS"
  | "HUSTLE-RADAR"
  | "PIDGIN-SYNTH";

export interface StreetIntelZone {
  hood: string;
  alertEn: string;
  alertPidgin: string;
  heat: "HIGH" | "MEDIUM" | "CALM";
  tag: string;
}

export interface CityNode {
  id: string;
  name: string;
  region: "NIGERIA" | "DIASPORA";
  lat: number;
  lng: number;
  tag: string;
  vibeEn: string;
  vibePidgin: string;
  pulseScore: number;
  color: string;
  streetZones: StreetIntelZone[];
}

export interface CityTelemetry extends CityNode {
  temperatureC?: number;
  humidity?: number;
  windKmh?: number;
  solarWm2?: number;
  aqi?: number;
  weatherLabel?: string;
  solarGrade?: string;
  isLiveWeather?: boolean;
}

export interface CorridorArc {
  id: string;
  from: string;
  to: string;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  category: Exclude<OpsLens, "ALL">;
  label: string;
  color: string;
}

export interface FlightState {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lng: number;
  altitudeM: number;
  velocityKmh: number;
  heading: number;
  isSimulated?: boolean;
}

export interface FxRates {
  usdNgn: number;
  gbpNgn: number;
  eurNgn: number;
  cadNgn: number;
  cnyNgn: number;
  ghsNgn: number;
  kesNgn: number;
  source: string;
  updatedAt: string;
  isLive: boolean;
}

export interface NewsIntelItem {
  id: string;
  title: string;
  pidginSummary: string;
  source: string;
  category: Exclude<OpsLens, "ALL">;
  agent: AgentId;
  link: string;
  publishedAt: string;
  heatScore: number;
  imageUrl?: string; // Picsum seeded image for visual appeal
  isToday?: boolean; // True only for local/TODAY news
  fullContent?: string; // Full article HTML or text content
}

export interface SocialTrendItem {
  id: string;
  title: string;
  platform:
    | "Community Forum"
    | "Open Microblog"
    | "Grassroots Thread"
    | "Daily Social Pulse"
    | "Local Search Pulse"
    | "Tech Forum";
  engagement: string;
  tag: string;
  url: string;
  publishedAt: string;
  crawledAt?: string;
}

export interface HistoricalNewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  tag: string;
  category: string;
  heatScore: number;
  pidginSummary: string;
  agent: string;
}

export interface RemoteHustleItem {
  id: string;
  title: string;
  company: string;
  tags: string[];
  location: string;
  salaryHint: string;
  ngSyncScore: number;
  verifiedSafe: boolean;
  url: string;
  source: string;
  publishedAt: string;
}

export interface AgentEvent {
  id: string;
  timestamp: string;
  agent: AgentId;
  category: Exclude<OpsLens, "ALL">;
  messageEn: string;
  messagePidgin: string;
  latencyMs: number;
  status: "LIVE" | "SYNCED" | "ALERT";
}

export interface HeatmapCell {
  day: string;
  slot: number;
  intensity: number;
  category: Exclude<OpsLens, "ALL">;
}

export interface PulseSnapshot {
  fetchedAt: string;
  fx: FxRates;
  cities: CityTelemetry[];
  arcs: CorridorArc[];
  flights: FlightState[];
  airspaceSource: "OPENSKY_LIVE" | "FALLBACK_SIM";
  news: NewsIntelItem[];
  socialTrends: SocialTrendItem[];
  hustles: RemoteHustleItem[];
  initialEvents: AgentEvent[];
  heatmap: HeatmapCell[];
  feedStatuses: {
    fx: "LIVE" | "CACHED";
    weather: "LIVE" | "CACHED";
    airspace: "LIVE" | "FALLBACK";
    news: "LIVE" | "CACHED";
    social: "LIVE" | "CACHED";
    hustles: "LIVE" | "CACHED";
  };
}
