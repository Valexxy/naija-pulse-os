"use client";

import {
  TrendingUp,
  Search,
} from "lucide-react";
import { useEffect, useState, useRef, useMemo } from "react";

interface CommodityPrice {
  id: string;
  commodity: string;
  state: string;
  lga: string;
  market: string;
  priceNgn: number;
  minPriceNgn?: number;
  maxPriceNgn?: number;
  distanceKm?: number;
  sourcesCompared?: Array<{ name: string; priceNgn: number }>;
  unit: string;
  date: string;
  source: string;
  lastSeen: string;
  coordinates?: { lat: number; lng: number };
}

interface CommodityPriceTrackerProps {
  initialPrices?: CommodityPrice[];
  onPriceSelected?: (price: CommodityPrice) => void;
  initialLocation?: { lat: number; lng: number };
  initialState?: string;
  initialTown?: string;
  locationLabel?: string;
}

export function CommodityPriceTracker({
  initialPrices,
  onPriceSelected,
  initialLocation,
  initialState,
  initialTown,
  locationLabel,
}: CommodityPriceTrackerProps) {
  const [prices, setPrices] = useState<CommodityPrice[]>(initialPrices ?? []);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<{
    commodity?: string;
    state?: string;
    location?: string;
  }>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPrice, setSelectedPrice] = useState<CommodityPrice | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  // Initial fetch or use provided data
  useEffect(() => {
    if (initialPrices && initialPrices.length > 0) {
      setPrices(initialPrices);
    }
  }, [initialPrices]);

  // Initial fetch with location + 3-minute automatic live market scan
  useEffect(() => {
    const controller = new AbortController();
    const run = () =>
      fetchPrices(
        {
          location: initialLocation ? `${initialLocation.lat},${initialLocation.lng}` : undefined,
          state: initialState,
          town: initialTown,
        },
        controller.signal
      );
    void run();
    const autoMarketId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void run();
    }, 300_000);
    return () => {
      controller.abort();
      clearInterval(autoMarketId);
    };
  }, [initialLocation?.lat, initialLocation?.lng, initialState, initialTown]);

  // Fetch new prices from API
  const fetchPrices = async (
    filters?: {
      commodity?: string;
      state?: string;
      town?: string;
      location?: string;
    },
    signal?: AbortSignal
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters?.commodity) params.append("commodity", filters.commodity);
      if (filters?.state) params.append("state", filters.state);
      if (filters?.town) params.append("town", filters.town);
      if (filters?.location) params.append("location", filters.location);

      const res = await fetch(`/api/commodity-prices?${params.toString()}`, { signal });
      if (!res.ok) throw new Error("Failed to fetch prices");
      const data = (await res.json()) as { prices: CommodityPrice[]; lastScan: string };
      setPrices(data.prices);
      try {
        localStorage.setItem("naija_pulse_cached_prices", JSON.stringify(data.prices));
      } catch {}
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        const cached = localStorage.getItem("naija_pulse_cached_prices");
        if (cached) setPrices(JSON.parse(cached) as CommodityPrice[]);
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  // Handle price selection
  const handleSelectPrice = (price: CommodityPrice) => {
    setSelectedPrice(price);
    setShowDetails(true);
    onPriceSelected?.(price);
  };

  // Handle deselect
  const handleDeselect = () => {
    setSelectedPrice(null);
    setShowDetails(false);
  };

  // Compute filtered prices
  const filteredPrices = useMemo(() => {
    let result = [...prices];

    // Filter by commodity
    const commodityQ = filter.commodity?.trim().toLowerCase();
    if (commodityQ) {
      result = result.filter((p) => p.commodity.toLowerCase().includes(commodityQ));
    }

    // Filter by state
    const stateQ = filter.state?.trim();
    if (stateQ) {
      result = result.filter((p) => p.state.toLowerCase() === stateQ.toLowerCase());
    }

    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.commodity.toLowerCase().includes(q) ||
          p.market.toLowerCase().includes(q) ||
          p.lga.toLowerCase().includes(q) ||
          p.state.toLowerCase().includes(q)
      );
    }

    // Sort by lastSeen (most recent first)
    result.sort(
      (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
    );

    return result;
  }, [prices, filter, searchQuery]);

  // Price-to-NAIRA conversion helper
  const getCurrencySymbol = (commodity: string) => {
    const symbols: Record<string, string> = {
      "RICE (50kg bag)": "₦",
      "BEANS (50kg bag)": "₦",
      "SEMOVITA (50kg)": "₦",
      "PETROL (per litre)": "₦",
    };
    return symbols[commodity] || "₦";
  };

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-emerald-300 uppercase">
            <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
            COMMODITY PRICES
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8px] text-emerald-200">
              2026
            </span>
            {locationLabel && (
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9px] text-cyan-200">
                📍 {locationLabel}
              </span>
            )}
            {filteredPrices.length > 0 && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200">
                Range: ₦{Math.min(...filteredPrices.map((p) => p.priceNgn)).toLocaleString()} – ₦{Math.max(...filteredPrices.map((p) => p.priceNgn)).toLocaleString()}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Real-time market prices for essential commodities across Nigerian states
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-2 font-mono text-[9px]">
          <button
            type="button"
            onClick={() => setFilter({})}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${
              Object.keys(filter).length === 0 ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-white"
            }`}
          >
            ALL
          </button>
          {filter.commodity && (
            <button
              type="button"
              onClick={() => setFilter({ commodity: undefined })}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-slate-400 hover:text-white`}
            >
              Clear
            </button>
          )}
          {filter.state && (
            <button
              type="button"
              onClick={() => setFilter({ state: undefined })}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-slate-400 hover:text-white`}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Filter Controls */}
      <div className="mt-3 mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search commodity (rice, beans, fuel...)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <select
            value={filter.state || ""}
            onChange={(e) =>
              setFilter((prev) => ({ ...prev, state: e.target.value || undefined }))
            }
            className="w-full sm:w-auto rounded-lg border border-cyan-500/40 bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">All States</option>
            <option value="Lagos">Lagos</option>
            <option value="Anambra">Anambra</option>
            <option value="Oyo">Oyo</option>
            <option value="Kano">Kano</option>
            <option value="Ogun">Ogun</option>
            <option value="FCT">FCT Abuja</option>
          </select>
        </div>
      </div>

      {/* Prices Grid */}
      <div className="space-y-3">
        {loading ? (
          <p className="text-[10px] text-slate-500 animate-pulse">
            Scanning commodity prices...
          </p>
        ) : filteredPrices.length === 0 ? (
          <p className="text-[10px] text-slate-500">
            No prices found. Try adjusting filters or search terms.
          </p>
        ) : (
          <>
            <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 ${showDetails ? "max-h-96 overflow-y-auto pr-1" : ""}`}>
            {(showDetails ? filteredPrices : filteredPrices.slice(0, 4)).map((price) => (
              <div
                key={price.id}
                onClick={() => handleSelectPrice(price)}
                className={`rounded-xl border border-slate-800/80 bg-gradient-to-br from-slate-950 to-slate-900/80 p-3 cursor-pointer transition hover:border-emerald-400/60 ${selectedPrice?.id === price.id ? "border-emerald-400 ring-1 ring-emerald-400/30" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-mono text-xs font-bold text-emerald-300 uppercase">
                    {price.commodity}
                  </div>
                  {price.distanceKm != null && (
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-cyan-200">
                      {price.distanceKm} km
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-sm font-extrabold text-white">
                  {price.minPriceNgn && price.maxPriceNgn
                    ? `₦${price.minPriceNgn.toLocaleString()} – ₦${price.maxPriceNgn.toLocaleString()}`
                    : `${getCurrencySymbol(price.commodity)}${price.priceNgn.toLocaleString()}`}
                </div>
                <div className="mt-1 flex items-center justify-between text-[9px] text-slate-400">
                  <span className="truncate">{price.market} · {price.lga}, {price.state}</span>
                  <span>{price.date}</span>
                </div>
                {price.sourcesCompared && price.sourcesCompared.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {price.sourcesCompared.map((sc, scIdx) => (
                      <span
                        key={`${sc.name}-${scIdx}`}
                        className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[7px] text-emerald-200"
                      >
                        {sc.name}: ₦{sc.priceNgn.toLocaleString()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Collapsible Dropdown Toggle */}
          {filteredPrices.length > 3 && (
            <button
              type="button"
              onClick={() => setShowDetails((s) => !s)}
              className="w-full rounded-lg border border-slate-800 bg-slate-950/80 py-2 font-mono text-[9px] text-amber-300 hover:border-emerald-400/50 transition"
            >
              {showDetails ? "Show less ▲" : `Show all ${filteredPrices.length} prices ▼`}
            </button>
          )}
          </>
        )}

        {/* Selected Price Details */}
        {showDetails && selectedPrice && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-slate-950/90 p-4">
            <div className="flex flex-col gap-2">
              <div className="font-mono text-xl font-bold text-emerald-300">
                {selectedPrice.commodity}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[24px] font-bold text-white">
                  {getCurrencySymbol(selectedPrice.commodity)}{selectedPrice.priceNgn.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400">
                  / {selectedPrice.unit}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[9px]">
                <div>
                  <span className="font-mono text-amber-300">Market:</span>
                  <span className="text-slate-300">{selectedPrice.market}</span>
                </div>
                <div>
                  <span className="font-mono font-mono text-amber-300">Location:</span>
                  <span className="text-slate-300">{selectedPrice.lga}, {selectedPrice.state}</span>
                </div>
                <div>
                  <span className="font-mono font-mono text-amber-300">Last Seen:</span>
                  <span className="text-slate-300">{new Date(selectedPrice.lastSeen).toLocaleString()}</span>
                </div>
                <div>
                  <span className="font-mono font-mono text-amber-300">Source:</span>
                  <span className="text-slate-300">{selectedPrice.source}</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-800/50">
                <button
                  type="button"
                  onClick={() => {
                    setShowDetails(false);
                    handleDeselect();
                  }}
                  className="w-full rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[9px] text-cyan-200 hover:bg-cyan-500/20 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}