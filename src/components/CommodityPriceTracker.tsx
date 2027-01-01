"use client";

import {
  TrendingUp,
  Search,
  ArrowUpDown,
  Download,
} from "lucide-react";
import { SpeakButton } from "./SpeakButton";
import NumberFlow from "@number-flow/react";
import { RotatingIcon } from "./ui/GenZMotionPrimitives";
import { useEffect, useState, useRef, useMemo } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";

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
  confidencePct?: number;
  consensusStatus?: "VERIFIED_CONSENSUS" | "CORROBORATED" | "SINGLE_SOURCE_WATCH";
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
  fxRates?: {
    usdNgn: number;
    gbpNgn: number;
    eurNgn: number;
    cadNgn: number;
    ghsNgn: number;
    kesNgn: number;
    cnyNgn?: number;
  };
}

export function CommodityPriceTracker({
  initialPrices,
  onPriceSelected,
  initialLocation,
  initialState,
  initialTown,
  locationLabel,
  fxRates,
}: CommodityPriceTrackerProps) {
  const [fxAmount, setFxAmount] = useState("100");
  const [fxCurrency, setFxCurrency] = useState<"USD" | "GBP" | "EUR" | "CAD" | "GHS" | "KES">("USD");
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
  const [socialSignalsCount, setSocialSignalsCount] = useState<number>(0);
  const [socialPlatforms, setSocialPlatforms] = useState<string[]>([]);
  const [showReportForm, setShowReportForm] = useState(false);
  const [repCommodity, setRepCommodity] = useState("PETROL (per litre)");
  const [repPrice, setRepPrice] = useState("");
  const [repMarket, setRepMarket] = useState("");
  const [repSubmitting, setRepSubmitting] = useState(false);
  const [repNotice, setRepNotice] = useState<string | null>(null);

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
      const data = (await res.json()) as {
        prices: CommodityPrice[];
        lastScan: string;
        socialSignalsCount?: number;
        socialPlatforms?: string[];
      };
      setPrices(data.prices);
      if (typeof data.socialSignalsCount === "number") setSocialSignalsCount(data.socialSignalsCount);
      if (Array.isArray(data.socialPlatforms)) setSocialPlatforms(data.socialPlatforms);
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

  const submitUserPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(repPrice.replace(/,/g, ""));
    if (!num || num <= 0 || repSubmitting) return;
    setRepSubmitting(true);
    setRepNotice(null);
    try {
      const res = await fetch("/api/commodity-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity: repCommodity,
          priceNgn: num,
          market: repMarket.trim() || `${initialTown || initialState || "Local"} Market`,
          state: initialState || "Nigeria",
          lga: initialTown || "Local",
          lat: initialLocation?.lat,
          lng: initialLocation?.lng,
        }),
      });
      if (res.ok) {
        setRepPrice("");
        setRepMarket("");
        setShowReportForm(false);
        setRepNotice(`Saved live price for ${repCommodity} (₦${num.toLocaleString()})`);
        void fetchPrices({
          location: initialLocation ? `${initialLocation.lat},${initialLocation.lng}` : undefined,
          state: initialState,
          town: initialTown,
        });
      }
    } catch {} finally {
      setRepSubmitting(false);
    }
  };

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-emerald-300 uppercase">
            <RotatingIcon>
              <TrendingUp className="h-4 w-4 text-amber-400" />
            </RotatingIcon>
            COMMODITY PRICES
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-200">
              {new Date().getFullYear()}
            </span>
            {locationLabel && (
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] text-cyan-200">
                📍 {locationLabel}
              </span>
            )}
            {filteredPrices.length > 0 && (
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-200 tabular-nums">
                Range: ₦<NumberFlow value={Math.min(...filteredPrices.map((p) => p.priceNgn))} /> – ₦<NumberFlow value={Math.max(...filteredPrices.map((p) => p.priceNgn))} />
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Real-time market prices for essential commodities across Nigerian states
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-2 font-mono text-[9px]">
          <SpeakButton
            text={filteredPrices
              .slice(0, 5)
              .map((p) => `${p.commodity} in ${p.state}: ${p.priceNgn} Naira`)
              .join(". ")}
          />
          {socialSignalsCount > 0 && (
            <span
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-amber-200"
              title={`Daily social scan: ${socialPlatforms.join(", ")}`}
            >
              📡 {socialSignalsCount} SOCIAL
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (filteredPrices.length === 0) return;
              const csv = [
                ["commodity", "state", "lga", "market", "price_ngn", "unit", "source", "date"].join(","),
                ...filteredPrices.map((p) =>
                  [
                    `"${p.commodity}"`,
                    `"${p.state}"`,
                    `"${p.lga}"`,
                    `"${p.market}"`,
                    p.priceNgn,
                    `"${p.unit}"`,
                    `"${p.source}"`,
                    `"${p.date}"`,
                  ].join(",")
                ),
              ].join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
              const u = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = u;
              a.download = `naija-pulse-market-prices-${(initialState || "ng").toLowerCase().replace(/\s+/g, "-")}.csv`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              URL.revokeObjectURL(u);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 font-bold text-cyan-200 hover:bg-cyan-500/30"
            title="Export market prices CSV for NGOs, Gov & Agribusiness"
          >
            <Download className="h-3 w-3" /> CSV
          </button>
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

      {/* Live Naira FX Quick Converter */}
      {fxRates && (
        <div className="mt-3 rounded-xl border border-emerald-500/25 bg-slate-900/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-emerald-300">FX → ₦:</span>
            <input
              type="number"
              min="0"
              value={fxAmount}
              onChange={(e) => setFxAmount(e.target.value)}
              aria-label="FX amount"
              className="w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-white focus:border-emerald-400 focus:outline-none"
            />
            <select
              value={fxCurrency}
              onChange={(e) => setFxCurrency(e.target.value as typeof fxCurrency)}
              aria-label="FX currency"
              className="rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-cyan-200 focus:border-emerald-400 focus:outline-none"
            >
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="EUR">EUR</option>
              <option value="CAD">CAD</option>
              <option value="GHS">GHS</option>
              <option value="KES">KES</option>
            </select>
          </div>
          <div className="font-bold text-emerald-200 tabular-nums">
            = ₦
            {Math.round(
              (parseFloat(fxAmount) || 0) *
                (fxCurrency === "USD"
                  ? fxRates.usdNgn
                  : fxCurrency === "GBP"
                  ? fxRates.gbpNgn
                  : fxCurrency === "EUR"
                  ? fxRates.eurNgn
                  : fxCurrency === "CAD"
                  ? fxRates.cadNgn
                  : fxCurrency === "GHS"
                  ? fxRates.ghsNgn
                  : fxRates.kesNgn)
            ).toLocaleString()}
          </div>
        </div>
      )}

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

      {/* Prices Table (TanStack Table) */}
      <div className="space-y-3">
        {loading ? (
          <p className="text-xs text-zinc-400 animate-pulse">
            Scanning commodity prices...
          </p>
        ) : filteredPrices.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No prices found. Try adjusting filters or search terms.
          </p>
        ) : (
          <CommodityPricesTable
            prices={showDetails ? filteredPrices : filteredPrices.slice(0, 8)}
            selectedId={selectedPrice?.id}
            onSelect={handleSelectPrice}
            getCurrencySymbol={getCurrencySymbol}
            totalCount={filteredPrices.length}
            showDetails={showDetails}
            onToggleDetails={() => setShowDetails((s) => !s)}
          />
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

const priceColHelper = createColumnHelper<CommodityPrice>();

function CommodityPricesTable({
  prices,
  selectedId,
  onSelect,
  getCurrencySymbol,
  totalCount,
  showDetails,
  onToggleDetails,
}: {
  prices: CommodityPrice[];
  selectedId?: string;
  onSelect: (p: CommodityPrice) => void;
  getCurrencySymbol: (c: string) => string;
  totalCount: number;
  showDetails: boolean;
  onToggleDetails: () => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns = useMemo(
    () => [
      priceColHelper.accessor("commodity", {
        header: "Item",
        cell: (info) => (
          <span className="font-sans text-xs font-semibold text-white">{info.getValue()}</span>
        ),
      }),
      priceColHelper.accessor("priceNgn", {
        header: "Price",
        cell: (info) => {
          const p = info.row.original;
          return (
            <div className="space-y-0.5">
              <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums block">
                {p.minPriceNgn && p.maxPriceNgn
                  ? `₦${p.minPriceNgn.toLocaleString()}–₦${p.maxPriceNgn.toLocaleString()}`
                  : `${getCurrencySymbol(p.commodity)}${p.priceNgn.toLocaleString()}`}
              </span>
              {typeof p.confidencePct === "number" && (
                <span
                  className={`inline-block rounded px-1 py-0.2 font-mono text-[8px] font-bold ${
                    p.consensusStatus === "VERIFIED_CONSENSUS"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-cyan-500/15 text-cyan-200"
                  }`}
                  title={
                    p.sourcesCompared?.map((s) => `${s.name}: ₦${s.priceNgn.toLocaleString()}`).join(" | ") || ""
                  }
                >
                  ✓ {p.confidencePct}% · {p.sourcesCompared?.length ?? 1} SRC
                </span>
              )}
            </div>
          );
        },
      }),
      priceColHelper.accessor("market", {
        header: "Market",
        cell: (info) => {
          const p = info.row.original;
          return (
            <span className="font-sans text-[11px] text-zinc-400">
              {p.market} · {p.state}
            </span>
          );
        },
      }),
      priceColHelper.accessor((row) => row.distanceKm ?? 999, {
        id: "distanceKm",
        header: "Dist",
        cell: (info) => {
          const km = info.row.original.distanceKm;
          return (
            <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
              {km != null ? `${km} km` : "—"}
            </span>
          );
        },
      }),
    ],
    [getCurrencySymbol]
  );

  const table = useReactTable({
    data: prices,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-2 min-w-0">
      {/* Mobile-first compact cards (< sm) so all columns fit cleanly on narrow phones */}
      <div className="space-y-2 sm:hidden">
        {prices.map((p) => {
          const isSel = selectedId === p.id;
          const priceLabel =
            p.minPriceNgn && p.maxPriceNgn
              ? `₦${p.minPriceNgn.toLocaleString()}–₦${p.maxPriceNgn.toLocaleString()}`
              : `${getCurrencySymbol(p.commodity)}${p.priceNgn.toLocaleString()}`;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              className={`w-full text-left rounded-xl border p-2.5 transition ${
                isSel
                  ? "border-emerald-400/50 bg-emerald-500/10"
                  : "border-white/10 bg-zinc-950/75 hover:bg-white/5"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="font-sans text-xs font-semibold text-white break-words">
                    {p.commodity}
                  </div>
                  <div className="mt-0.5 font-sans text-[11px] text-zinc-400 break-words">
                    {p.market} · {p.state}
                  </div>
                </div>
                <div className="shrink-0 text-right space-y-0.5">
                  <div className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                    {priceLabel}
                  </div>
                  <div className="flex items-center justify-end gap-1.5 font-mono text-[9px] text-zinc-300">
                    {typeof p.confidencePct === "number" && (
                      <span
                        className={`rounded px-1 py-0.5 font-bold ${
                          p.consensusStatus === "VERIFIED_CONSENSUS"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-cyan-500/15 text-cyan-200"
                        }`}
                      >
                        ✓ {p.confidencePct}% · {p.sourcesCompared?.length ?? 1} SRC
                      </span>
                    )}
                    {p.distanceKm != null && (
                      <span className="text-zinc-400 tabular-nums">{p.distanceKm} km</span>
                    )}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop / Tablet sortable table (sm+) */}
      <div className="hidden sm:block overflow-x-auto rounded-2xl border border-white/10 bg-zinc-950/75">
        <table className="w-full text-left border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-white/10 font-sans text-[11px] font-medium text-zinc-400">
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2">
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="inline-flex items-center gap-1 hover:text-white transition"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-white/5">
            {table.getRowModel().rows.map((row) => {
              const isSel = selectedId === row.original.id;
              return (
                <tr
                  key={row.id}
                  onClick={() => onSelect(row.original)}
                  className={`cursor-pointer transition hover:bg-white/5 ${isSel ? "bg-emerald-500/10" : ""}`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {totalCount > 8 && (
        <button
          type="button"
          onClick={onToggleDetails}
          className="w-full rounded-xl border border-white/10 bg-white/5 py-2 font-sans text-xs font-medium text-zinc-300 hover:bg-white/10 transition"
        >
          {showDetails ? "Show less" : `Show all ${totalCount} prices`}
        </button>
      )}
    </div>
  );
}