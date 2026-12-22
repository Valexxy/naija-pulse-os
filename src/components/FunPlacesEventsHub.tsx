"use client";

import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface FunPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  distanceKm: number;
  phone: string;
  hours: string;
  address: string;
}

interface FunEvent {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

interface RouteOption {
  label: string;
  durationMin: number;
  distanceKm: number;
  summary: string;
}

export function FunPlacesEventsHub({
  lat,
  lng,
  city,
  onOpenReader,
}: {
  lat: number;
  lng: number;
  city: string;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [tab, setTab] = useState<"all" | "places" | "health" | "events">("all");
  const [search, setSearch] = useState("");
  const [places, setPlaces] = useState<FunPlace[]>([]);
  const [events, setEvents] = useState<FunEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [routeTarget, setRouteTarget] = useState<string | null>(null);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [routeLoading, setRouteLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/fun-events?lat=${lat}&lng=${lng}&city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setPlaces(Array.isArray(d.places) ? d.places : []);
        setEvents(Array.isArray(d.events) ? d.events : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lat, lng, city]);

  const checkBestRoute = async (place: FunPlace) => {
    setRouteTarget(place.name);
    setRouteLoading(true);
    setRoutes([]);
    try {
      const res = await fetch(
        `/api/route-eta?fromLat=${lat}&fromLng=${lng}&toLat=${place.lat}&toLng=${place.lng}`
      );
      if (res.ok) {
        const d = await res.json();
        const built: RouteOption[] = [];
        if (typeof d.durationMin === "number" && typeof d.distanceKm === "number") {
          built.push({
            label: `Primary (${d.engine || "Best Route"})`,
            durationMin: d.durationMin,
            distanceKm: d.distanceKm,
            summary: Array.isArray(d.steps) && d.steps.length > 0 ? d.steps.join(" → ") : "Fastest available corridor",
          });
        }
        if (Array.isArray(d.alternatives)) {
          for (const alt of d.alternatives) {
            built.push({
              label: alt.label || "Bypass Route",
              durationMin: alt.durationMin ?? d.durationMin,
              distanceKm: alt.distanceKm ?? d.distanceKm,
              summary: "Alternative traffic-bypass corridor",
            });
          }
        }
        setRoutes(built);
      }
    } catch {}
    setRouteLoading(false);
  };

  const healthPlaces = places.filter((p) => ["PHARMACY", "HOSPITAL", "CLINIC"].includes(p.category));
  const funPlaces = places.filter((p) =>
    ["CINEMA", "NIGHTCLUB", "BAR", "PUB", "RESTAURANT", "CAFE", "FAST FOOD", "THEATRE", "EVENTS VENUE", "ARTS CENTRE", "PARK", "WATER PARK", "AMUSEMENT ARCADE", "BOWLING ALLEY", "HOTEL", "GUEST HOUSE", "ATTRACTION"].includes(p.category)
  );
  const q = search.trim().toLowerCase();
  const basePlaces = tab === "health" ? healthPlaces : tab === "places" ? funPlaces : places;
  const activePlaces = q
    ? basePlaces.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.address.toLowerCase().includes(q))
    : basePlaces;
  const visiblePlaces = expanded ? activePlaces : activePlaces.slice(0, 8);
  const visibleEvents = expanded ? events : events.slice(0, 4);

  return (
    <section
      id="sec-fun"
      className="rounded-2xl border border-amber-500/25 bg-[#070f1d]/90 p-4 shadow-[0_0_30px_rgba(245,158,11,0.08)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">
            🎉 FUN PLACES NEAR ME · LIVE EVENTS · BEST ROUTES
          </h2>
          <p className="text-[11px] text-slate-400">
            Cinemas, lounges, clubs, parks & concerts around {city} with 1-tap traffic-aware routes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setTab("all")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
              tab === "all"
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/50"
                : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
            }`}
          >
            🏪 ALL PLACES ({places.length})
          </button>
          <button
            onClick={() => setTab("places")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
              tab === "places"
                ? "bg-amber-500/25 text-amber-200 border border-amber-400/50"
                : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
            }`}
          >
            🎉 FUN PLACES ({funPlaces.length})
          </button>
          <button
            onClick={() => setTab("health")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
              tab === "health"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/50"
                : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
            }`}
          >
            💊 PHARMACIES ({healthPlaces.length})
          </button>
          <button
            onClick={() => setTab("events")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
              tab === "events"
                ? "bg-pink-500/25 text-pink-200 border border-pink-400/50"
                : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
            }`}
          >
            🎤 EVENTS ({events.length})
          </button>
        </div>
      </div>

      {routeTarget && (
        <div className="mb-3 rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-emerald-300">
              🛣️ Best Routes to {routeTarget}
            </span>
            <button
              onClick={() => setRouteTarget(null)}
              className="text-[10px] text-slate-400 hover:text-white"
            >
              CLOSE ✕
            </button>
          </div>
          {routeLoading ? (
            <p className="text-slate-400 text-[11px]">Calculating OSRM traffic-bypass routes...</p>
          ) : routes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {routes.map((r, i) => (
                <div key={i} className="rounded-lg bg-slate-900/80 p-2 border border-emerald-500/20">
                  <div className="font-bold text-emerald-200">
                    {r.label} · {r.durationMin} min ({r.distanceKm} km)
                  </div>
                  <div className="text-[10px] text-slate-400">{r.summary}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 text-[11px]">No route data available for this pin.</p>
          )}
        </div>
      )}

      {tab !== "events" && places.length > 0 && (
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${places.length} nearby businesses, banks, markets, hotels, pharmacies...`}
          className="mb-3 w-full rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
        />
      )}

      {loading ? (
        <div className="text-xs text-slate-400 py-4 text-center">
          Scanning {city} for fun places &amp; live events...
        </div>
      ) : tab === "all" || tab === "places" || tab === "health" ? (
        activePlaces.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">
            No OpenStreetMap hangout spots mapped within 6km yet. Try switching city or GPS.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {visiblePlaces.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      {p.category}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-300">
                      {p.distanceKm} km
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white line-clamp-1">{p.name}</div>
                  <div className="text-[10px] text-slate-400 line-clamp-1">{p.address}</div>
                  {p.hours && (
                    <div className="text-[10px] text-cyan-300 mt-0.5 line-clamp-1">🕒 {p.hours}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    onClick={() => checkBestRoute(p)}
                    className="flex-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10px] font-bold text-emerald-200"
                  >
                    🛣️ BEST ROUTE
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[10px] font-bold text-sky-200"
                  >
                    🗺️ GMAPS
                  </a>
                  {p.phone && (
                    <a
                      href={`tel:${p.phone}`}
                      className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-bold text-cyan-200"
                    >
                      📞 CALL
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : events.length === 0 ? (
        <div className="text-xs text-slate-400 py-4 text-center">
          No live event feeds found for {city} right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {visibleEvents.map((ev, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onOpenReader({ title: ev.title, source: ev.source, url: ev.link })}
              className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 text-left hover:border-pink-400/50 transition flex flex-col justify-between gap-1.5"
            >
              <div className="text-xs font-bold text-white line-clamp-2">{ev.title}</div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="text-pink-300 font-semibold">{ev.source}</span>
                <span className="text-cyan-300 font-mono">READ IN-APP</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {((tab !== "events" && activePlaces.length > 8) || (tab === "events" && events.length > 4)) && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 w-full py-1.5 rounded-lg border border-slate-700/70 bg-slate-900/60 text-[10px] font-bold text-slate-300 hover:text-white"
        >
          {expanded ? "COLLAPSE ▲" : `SHOW ALL ${tab === "events" ? events.length : activePlaces.length} ▼`}
        </button>
      )}
    </section>
  );
}
