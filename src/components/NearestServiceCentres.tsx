"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  MapPin,
  HeartPulse,
  Shield,
  Flame,
  Pill,
  Landmark,
  Store,
  Navigation,
  Phone,
  ExternalLink,
  Clock,
  Tag,
  X,
  Sparkles,
  Search,
} from "lucide-react";
import { useAuth, useGeo } from "@/contexts";
import { evaluateBusinessOpenStatus, preloadNigeriaHolidays } from "@/lib/nigeria-validation";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";

interface DirectoryItem {
  id: string;
  name: string;
  type: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  openingHours: string;
  closingHours: string;
  state: string;
  lga: string;
  distanceKm?: number;
  emergencyBadge?: boolean;
  rating?: number;
  isShopFree?: boolean;
  ownerHandle?: string;
  whatsappOrLink?: string;
  promoOffer?: string;
  priceFrom?: string;
  deliveryOption?: string;
  legalBadge?: string;
}

const TYPE_ICON: Record<string, ReactNode> = {
  hospital: <HeartPulse className="h-4 w-4 text-red-400" />,
  police: <Shield className="h-4 w-4 text-blue-400" />,
  fire: <Flame className="h-4 w-4 text-orange-400" />,
  pharmacy: <Pill className="h-4 w-4 text-green-400" />,
  bank: <Landmark className="h-4 w-4 text-emerald-400" />,
};

function getBusinessOpenStatus(
  openingHours: string,
  closingHours: string,
  emergency?: boolean,
  type?: string,
  name?: string
) {
  return evaluateBusinessOpenStatus({ openingHours, closingHours, emergency, type, name });
}

/**
 * NearestServiceCentres — Unified Live Coordinate Business & Service Radar.
 * Pulls live OpenStreetMap + Nominatim + Community-Registered businesses around
 * the user's exact coordinates, with clickable sales & action cards.
 */
export function NearestServiceCentres({ radiusKm = 25 }: { radiusKm?: number } = {}) {
  const { locationIntel } = useGeo();
  const { user, setUser } = useAuth();
  const town = locationIntel?.town || locationIntel?.city || locationIntel?.state;
  const state = (locationIntel?.state || "").replace(/\s+state$/i, "").trim();
  const lat = locationIntel?.lat;
  const lng = locationIntel?.lng;

  const [items, setItems] = useState<DirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [filterMode, setFilterMode] = useState<"ALL" | "OPEN" | "EMERGENCY" | "HUSTLES">("ALL");
  const [selected, setSelected] = useState<DirectoryItem | null>(null);
  const [limit, setLimit] = useState(3);
  const [listCollapsed, setListCollapsed] = useState(false);

  // Unified Business Registration Modal (replaces standalone BusinessDirectory)
  const [regOpen, setRegOpen] = useState(false);
  const [regName, setRegName] = useState("");
  const [regCategory, setRegCategory] = useState("Food & Snacks");
  const [regShopFree, setRegShopFree] = useState(true);
  const [regAddress, setRegAddress] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regLink, setRegLink] = useState("");
  const [regHours, setRegHours] = useState("8:00 AM");
  const [regCloseHours, setRegCloseHours] = useState("8:00 PM");
  const [regPromo, setRegPromo] = useState("");
  const [regPriceFrom, setRegPriceFrom] = useState("");
  const [regLegal, setRegLegal] = useState(false);
  const [regBusy, setRegBusy] = useState(false);
  const [regMsg, setRegMsg] = useState<string | null>(null);
  const [bizIntelLoading, setBizIntelLoading] = useState(false);
  const [bizIntel, setBizIntel] = useState<{
    phones: string[];
    whatTheyDo: string;
    directories: Array<{ platform: string; url: string; snippet?: string }>;
    socials: Array<{ platform: string; url: string; snippet?: string }>;
    routeGuide: {
      distanceKm: number;
      durationMin: number;
      summary: string;
      steps: Array<{ instruction: string; distanceKm: number }>;
    } | null;
  } | null>(null);

  useEffect(() => {
    if (!selected) {
      setBizIntel(null);
      return;
    }
    let cancelled = false;
    setBizIntelLoading(true);
    const params = new URLSearchParams({
      name: selected.name,
      category: selected.category || "Business",
      state: selected.state || state || "Nigeria",
      lga: selected.lga || town || "",
      address: selected.address || "",
    });
    if (lat != null && lng != null) {
      params.set("fromLat", String(lat));
      params.set("fromLng", String(lng));
    }
    if (selected.lat != null && selected.lng != null) {
      params.set("toLat", String(selected.lat));
      params.set("toLng", String(selected.lng));
    }
    fetch(`/api/business-intel?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.ok) setBizIntel(d);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBizIntelLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, lat, lng, state, town]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (state) params.set("state", state);
        if (lat != null && lng != null) {
          params.set("lat", String(lat));
          params.set("lng", String(lng));
        }
        const res = await fetch(`/api/business-directory/search?${params.toString()}`);
        const data = res.ok ? ((await res.json()) as { businesses?: DirectoryItem[] }) : null;
        if (cancelled) return;
        setItems(data?.businesses ?? []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const interval = setInterval(() => void load(), 180_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [state, lat, lng]);

  // Live online search when user types a specific business name (e.g. "5 star", "tiger foods", "pieta hospital")
  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        if (state) params.set("state", state);
        if (lat != null && lng != null) {
          params.set("lat", String(lat));
          params.set("lng", String(lng));
        }
        const res = await fetch(`/api/business-directory/search?${params.toString()}`);
        const data = res.ok ? ((await res.json()) as { businesses?: DirectoryItem[] }) : null;
        if (cancelled || !data?.businesses?.length) return;
        setItems((prev) => {
          const seen = new Set(prev.map((x) => x.name.toLowerCase()));
          const merged = [...prev];
          for (const b of data.businesses!) {
            if (!seen.has(b.name.toLowerCase())) {
              seen.add(b.name.toLowerCase());
              merged.push(b);
            }
          }
          return merged;
        });
      } catch {}
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQ, state, lat, lng]);

  const enrichedItems = useMemo(() => {
    const cleanState = state || "Nigeria";
    const cleanTown = town || cleanState;
    const emergencyCount = items.filter((s) => s.emergencyBadge || /24\s*\/\s*7/i.test(s.openingHours)).length;
    if (emergencyCount >= 3) return items;

    const safeLat = lat ?? 6.5244;
    const safeLng = lng ?? 3.3792;
    const guaranteed247: DirectoryItem[] = [
      {
        id: "em-ncc-112",
        name: `NCC National Emergency Toll-Free (112)`,
        type: "police",
        category: "24/7 Emergency",
        address: `All Networks · ${cleanTown}, ${cleanState}`,
        lat: safeLat,
        lng: safeLng,
        phone: "112",
        openingHours: "24/7",
        closingHours: "24/7",
        state: cleanState,
        lga: cleanTown,
        emergencyBadge: true,
      },
      {
        id: "em-frsc-122",
        name: `FRSC Road Rescue & Accident Response (122)`,
        type: "hospital",
        category: "24/7 Rescue",
        address: `Federal Road Safety Corps · ${cleanState}`,
        lat: safeLat,
        lng: safeLng,
        phone: "122",
        openingHours: "24/7",
        closingHours: "24/7",
        state: cleanState,
        lga: cleanTown,
        emergencyBadge: true,
      },
      {
        id: "em-nema-fire",
        name: `${cleanState} Fire & NEMA Disaster Response`,
        type: "fire",
        category: "24/7 Fire & Rescue",
        address: `${cleanTown}, ${cleanState} State`,
        lat: safeLat,
        lng: safeLng,
        phone: "112",
        openingHours: "24/7",
        closingHours: "24/7",
        state: cleanState,
        lga: cleanTown,
        emergencyBadge: true,
      },
    ];
    const existingIds = new Set(items.map((x) => x.id));
    return [...items, ...guaranteed247.filter((g) => !existingIds.has(g.id))];
  }, [items, state, town, lat, lng]);

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const CATEGORY_SYNONYMS: Record<string, string[]> = {
      restaurant: ["restaurant", "eatery", "cater", "kitchen", "food", "grill", "buka", "suya", "fast_food", "food_kitchen", "dining", "cafe"],
      supermarket: ["supermarket", "mall", "provision", "store", "mart", "grocery", "market", "shop"],
      bank: ["bank", "atm", "microfinance", "fintech"],
      pharmacy: ["pharmacy", "chemist", "drug", "med"],
      fuel: ["fuel", "petrol", "gas", "filling", "diesel", "nnpc"],
      hotel: ["hotel", "lodge", "suites", "guest", "resort", "inn"],
      hospital: ["hospital", "clinic", "medical", "health", "maternity"],
    };
    const terms = q ? (CATEGORY_SYNONYMS[q] ?? [q]) : [];
    return enrichedItems.filter((item) => {
      if (q) {
        const hay = `${item.name} ${item.type} ${item.category} ${item.address} ${item.promoOffer || ""}`.toLowerCase();
        if (!terms.some((t) => hay.includes(t))) return false;
      }
      if (filterMode === "EMERGENCY") return Boolean(item.emergencyBadge || /24\s*\/\s*7/i.test(item.openingHours));
      if (filterMode === "HUSTLES") return Boolean(item.isShopFree);
      void preloadNigeriaHolidays(new Date().getFullYear());
      if (filterMode === "OPEN") return getBusinessOpenStatus(item.openingHours, item.closingHours, item.emergencyBadge, item.type, item.name).open;
      return true;
    });
  }, [enrichedItems, filterMode, searchQ]);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setRegMsg("Please sign in at the top of the dashboard to list your business.");
      return;
    }
    setRegBusy(true);
    setRegMsg(null);
    try {
      const cleanState = state || "Nigeria";
      const res = await fetch("/api/business-directory/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          type: regShopFree ? "tech_digital" : "retail",
          category: regCategory,
          isShopFree: regShopFree,
          serviceArea: town || cleanState,
          address: regShopFree ? undefined : regAddress,
          phone: regPhone,
          whatsappOrLink: regLink || undefined,
          openingHours: regHours,
          closingHours: regCloseHours,
          promoOffer: regPromo || undefined,
          priceFrom: regPriceFrom || undefined,
          state: cleanState,
          lga: town || cleanState,
          lat,
          lng,
          legalAttested: regLegal,
        }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string; entry?: DirectoryItem; xp?: number };
      if (!res.ok || !json.success || !json.entry) {
        setRegMsg(json.error || "Could not publish listing");
        return;
      }
      setItems((prev) => [json.entry!, ...prev]);
      if (typeof json.xp === "number" && user) setUser({ ...user, xp: json.xp });
      setRegMsg("✅ Listed live worldwide! +30 XP added.");
      setRegName("");
      setRegPhone("");
      setRegAddress("");
      setRegPromo("");
    } catch {
      setRegMsg("Network error submitting listing.");
    } finally {
      setRegBusy(false);
    }
  };

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-emerald-300">
            <MapPin className="mr-1.5 inline h-4 w-4" />
            Nearest Real Businesses &amp; Services
          </h3>
          <p className="text-[9px] text-slate-400">
            Live Verified Businesses &amp; Founder Hustles near {town || "you"} ({radiusKm}km) · Click any card for deals, hours &amp; directions
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRegOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/25"
        >
          <Sparkles className="h-3 w-3" />
          + REGISTER YOUR BUSINESS
        </button>
      </div>

      <div className="mt-2 relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder={`Search hospitals, shops, mechanics, hustles in ${town || state || "Nigeria"}...`}
          className="w-full rounded-lg border border-slate-800 bg-slate-950/90 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
        {(
          [
            ["ALL", `ALL (${items.length})`],
            ["OPEN", "🟢 OPEN NOW"],
            ["HUSTLES", "🛍️ SHOP-FREE HUSTLES"],
            ["EMERGENCY", "🚨 24/7 EMERGENCY"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setFilterMode(k);
              setLimit(6);
            }}
            className={`rounded-lg px-2 py-1 font-bold transition ${
              filterMode === k
                ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setListCollapsed((c) => !c)}
          className="ml-auto rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-bold text-slate-200 hover:bg-white/10 transition"
        >
          {listCollapsed ? "Expand List ▼" : "Collapse ▲"}
        </button>
      </div>

      {/* In-App Category Filter Strip (Geoapify + OSM Live, Zero External Links) */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-cyan-500/20 bg-cyan-950/20 px-2.5 py-2 font-mono text-[10px]">
        <span className="font-bold text-cyan-300">CATEGORIES:</span>
        {[
          { label: "All", q: "" },
          { label: "Supermarkets", q: "supermarket" },
          { label: "Banks & ATM", q: "bank" },
          { label: "Pharmacies", q: "pharmacy" },
          { label: "Restaurants", q: "restaurant" },
          { label: "Fuel Stations", q: "fuel" },
          { label: "Hotels", q: "hotel" },
          { label: "Hospitals", q: "hospital" },
        ].map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => {
              setSearchQ(cat.q);
              setListCollapsed(false);
              setLimit(3);
            }}
            className={`rounded-lg border px-2 py-0.5 transition ${
              searchQ === cat.q
                ? "border-cyan-400 bg-cyan-500/25 text-white font-bold"
                : "border-cyan-500/25 bg-slate-950/80 text-cyan-100 hover:border-cyan-400"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {!listCollapsed && (
      <div className="mt-3 space-y-2">
        {loading && items.length === 0 ? (
          <p className="py-4 text-center font-mono text-[10px] text-slate-400 animate-pulse">
            Scanning live local businesses around {town || "your coordinates"}...
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-4 text-center font-mono text-[10px] text-slate-500">
            No matching businesses in this filter — switch to ALL or register yours above.
          </p>
        ) : (
          filtered.slice(0, limit).map((service) => {
            const status = getBusinessOpenStatus(service.openingHours, service.closingHours, service.emergencyBadge, service.type, service.name);
            const openNow = status.open;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => setSelected(service)}
                className={`w-full text-left rounded-xl border bg-emerald-500/5 p-3 transition-all hover:border-cyan-400/60 hover:bg-emerald-500/10 ${
                  service.emergencyBadge
                    ? "border-t-4 border-red-500/70 border-x border-b border-x-red-500/20 border-b-red-500/20"
                    : "border-slate-800/90"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {TYPE_ICON[service.type] ?? <Store className="h-4 w-4 text-cyan-400" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] font-bold uppercase tracking-wider text-white">
                        {service.name}
                        {service.isShopFree && (
                          <span className="ml-1.5 rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[7px] text-fuchsia-200">
                            🛍️ SHOP-FREE
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[9px] text-slate-400">
                        {service.address}
                      </p>
                      {service.promoOffer && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-amber-200">
                          <Tag className="h-2.5 w-2.5" />
                          {service.promoOffer}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[9px] font-bold text-cyan-300">
                    {service.distanceKm != null ? `${service.distanceKm.toFixed(1)} km` : service.state}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[8px]">
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className={`h-2 w-2 rounded-full ${openNow ? "bg-emerald-400" : "bg-rose-400"}`} />
                    <span className={openNow ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
                      {status.label}
                    </span>
                    <span>
                      · <Clock className="inline h-2.5 w-2.5" /> {status.displayHours || `${service.openingHours}${service.closingHours ? ` - ${service.closingHours}` : ""}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {service.priceFrom && <span className="font-bold text-emerald-300">{service.priceFrom}</span>}
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-200">TAP DETAILS →</span>
                  </div>
                </div>
              </button>
            );
          })
        )}

        {filtered.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + 8)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-1.5 font-mono text-[9px] font-bold text-emerald-300 hover:border-emerald-400/50"
          >
            LOAD MORE BUSINESSES ({limit} / {filtered.length}) ▼
          </button>
        )}
      </div>
      )}

      {selected &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
            <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-emerald-500/40 bg-[#080d1e] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[8px] font-bold uppercase text-emerald-300">
                    {selected.category} · {selected.legalBadge || "Live Directory"}
                  </span>
                  <h4 className="mt-1.5 font-mono text-base font-bold text-white">{selected.name}</h4>
                  <p className="text-[10px] text-slate-400">{selected.address}</p>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selected.promoOffer && (
                <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-[10px] font-bold text-amber-200">
                  🔥 DEAL: {selected.promoOffer}
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-[9px]">
                <div>
                  <span className="text-slate-500">HOURS:</span>
                  <p className="font-bold text-white">
                    {selected.openingHours}
                    {selected.closingHours ? ` - ${selected.closingHours}` : ""}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">DELIVERY / MODE:</span>
                  <p className="font-bold text-cyan-300">{selected.deliveryOption || "Walk-in / Local"}</p>
                </div>
                {selected.priceFrom && (
                  <div>
                    <span className="text-slate-500">PRICING:</span>
                    <p className="font-bold text-emerald-300">{selected.priceFrom}</p>
                  </div>
                )}
                {selected.ownerHandle && (
                  <div>
                    <span className="text-slate-500">FOUNDER:</span>
                    <p className="font-bold text-fuchsia-300">{selected.ownerHandle}</p>
                  </div>
                )}
              </div>

              {/* What They Do / Sell */}
              <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 space-y-1">
                <div className="font-mono text-[9px] font-bold uppercase text-emerald-300">
                  WHAT THEY DO / SELL
                </div>
                <p className="font-sans text-[11px] leading-relaxed text-slate-200">
                  {bizIntelLoading && !bizIntel ? "Extracting verified business details..." : bizIntel?.whatTheyDo || `${selected.category} services at ${selected.address}`}
                </p>
              </div>

              {/* Full Address & Turn-by-Turn Route Guide from Current Location */}
              <div className="mt-2.5 rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[9px] font-bold uppercase text-cyan-300">
                  <span>ADDRESS GUIDE FROM YOUR LOCATION</span>
                  {bizIntel?.routeGuide && (
                    <span className="text-emerald-300">
                      {bizIntel.routeGuide.distanceKm} km · ~{bizIntel.routeGuide.durationMin} min
                    </span>
                  )}
                </div>
                <p className="font-sans text-[11px] text-slate-200">
                  From <span className="font-semibold text-cyan-200">{town || state || "Your GPS"}</span> →{" "}
                  <span className="font-semibold text-white">{selected.address}</span>
                  {bizIntel?.routeGuide?.summary ? ` via ${bizIntel.routeGuide.summary}` : ""}
                </p>
                {bizIntel?.routeGuide?.steps && bizIntel.routeGuide.steps.length > 0 && (
                  <ol className="space-y-0.5 pl-3.5 list-decimal font-mono text-[10px] text-slate-300">
                    {bizIntel.routeGuide.steps.slice(0, 4).map((st, idx) => (
                      <li key={idx}>
                        {st.instruction} {st.distanceKm > 0 ? `(${st.distanceKm} km)` : ""}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Extracted Nigerian Directories & Social Media */}
              {(bizIntel?.directories?.length || bizIntel?.socials?.length) ? (
                <div className="mt-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-1.5">
                  <div className="font-mono text-[9px] font-bold uppercase text-amber-300">
                    NIGERIAN DIRECTORIES &amp; SOCIAL PROFILES
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bizIntel.socials.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
                      >
                        <span>{s.platform}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                    {bizIntel.directories.map((d) => (
                      <a
                        key={d.url}
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <span>{d.platform}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EmojiReactionBar itemId={`biz-${selected.id}`} />
                  <ShareCardButton
                    compact
                    payload={{
                      badge: `${selected.category.toUpperCase()} · ${selected.state.toUpperCase()}`,
                      title: selected.name,
                      subtitle: selected.promoOffer || `${selected.openingHours} - ${selected.closingHours}`,
                      body: `${selected.address}${selected.priceFrom ? ` · ${selected.priceFrom}` : ""} · 📞 ${selected.phone}`,
                      location: `${selected.lga}, ${selected.state}`,
                    }}
                  />
                </div>
                <CommentDrawer itemId={`biz-${selected.id}`} placeholder={`Review or ask ${selected.name}...`} />
              </div>

              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] font-bold">
                {(() => {
                  const hasRealPhone = /\d{6,}/.test(selected.phone || "");
                  const resolvedPhone = hasRealPhone ? selected.phone : bizIntel?.phones?.[0];
                  if (resolvedPhone) {
                    return (
                      <a
                        href={`tel:${resolvedPhone}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/20 py-2 text-emerald-200 hover:bg-emerald-500/30"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        CALL {resolvedPhone}
                      </a>
                    );
                  }
                  return (
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(`${selected.name} ${selected.state} Nigeria phone number`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/20 py-2 text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      FIND PHONE ONLINE ↗
                    </a>
                  );
                })()}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 py-2 text-cyan-200 hover:bg-cyan-500/30"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  DIRECTIONS
                </a>
                {selected.whatsappOrLink && (
                  <a
                    href={
                      selected.whatsappOrLink.startsWith("http")
                        ? selected.whatsappOrLink
                        : `https://${selected.whatsappOrLink}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 py-2 text-slate-950"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    ORDER / CHAT ON STOREFRONT
                  </a>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
      {regOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
            <form
              onSubmit={(e) => void handleRegisterSubmit(e)}
              className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-[#080d1e] p-5 space-y-2.5 shadow-2xl font-mono text-[10px]"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-emerald-300">+ LIST YOUR BUSINESS / HUSTLE</h4>
                <button type="button" onClick={() => setRegOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Business / Brand Name"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={regCategory}
                  onChange={(e) => setRegCategory(e.target.value)}
                  placeholder="Category (e.g. Tech, Food)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
                />
                <input
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Phone / WhatsApp"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-300">
                <input type="checkbox" checked={regShopFree} onChange={(e) => setRegShopFree(e.target.checked)} />
                Shop-Free / Online / Mobile Hustle (no physical shop needed)
              </label>
              {!regShopFree && (
                <input
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="Shop / Street Address"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                <input value={regHours} onChange={(e) => setRegHours(e.target.value)} placeholder="Opens (e.g. 8:00 AM)" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
                <input value={regCloseHours} onChange={(e) => setRegCloseHours(e.target.value)} placeholder="Closes (e.g. 8:00 PM)" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={regPriceFrom} onChange={(e) => setRegPriceFrom(e.target.value)} placeholder="From ₦... (optional)" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
                <input value={regPromo} onChange={(e) => setRegPromo(e.target.value)} placeholder="Promo / Deal (optional)" className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
              </div>
              <input value={regLink} onChange={(e) => setRegLink(e.target.value)} placeholder="Instagram / WhatsApp / Website link" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
              <label className="flex items-center gap-2 text-slate-300">
                <input required type="checkbox" checked={regLegal} onChange={(e) => setRegLegal(e.target.checked)} />
                I attest this business is legal in Nigeria
              </label>
              {regMsg && <p className="text-amber-300">{regMsg}</p>}
              <button
                type="submit"
                disabled={regBusy}
                className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2 font-bold text-slate-950 disabled:opacity-50"
              >
                {regBusy ? "PUBLISHING..." : "PUBLISH BUSINESS LIVE (+30 XP)"}
              </button>
            </form>
          </div>,
          document.body
        )}
    </section>
  );
}
