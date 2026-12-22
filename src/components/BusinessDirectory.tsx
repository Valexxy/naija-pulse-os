"use client";

import {
  Loader2,
  MapPin,
  AlertTriangle,
  Phone,
  Building,
  Stethoscope,
  Navigation,
  Store,
  Utensils,
  Flame,
  Heart,
  Search,
} from "lucide-react";
import { useEffect, useState, useRef, useMemo } from "react";

interface BusinessDirectoryEntry {
  id: string;
  name: string;
  type: "hospital" | "pharmacy" | "police" | "fire" | "bank" | "market" | "fuel_station" | "hotel" | "restaurant" | "other";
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
  lastVerified: string;
}

interface BusinessDirectorySearchProps {
  initialState?: string;
  initialLocation?: { lat: number; lng: number };
  onBusinessSelected?: (entry: BusinessDirectoryEntry) => void;
}

export function BusinessDirectory({
  initialState,
  initialLocation,
  onBusinessSelected,
}: BusinessDirectorySearchProps) {
  const [businesses, setBusinesses] = useState<BusinessDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<{
    type?: string;
    state?: string;
    lga?: string;
    query?: string;
  }>({});
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessDirectoryEntry | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [searchQuery, setSearchQuery] = useState("");

  const locationRef = useRef<{ lat: number; lng: number } | null>(null);

  // Sync state filter to detected location state (Anambra, Lagos, etc.)
  useEffect(() => {
    if (!initialState) return;
    const cleanState = initialState.replace(/\s+state$/i, "").trim();
    setFilter((prev) => ({ ...prev, state: cleanState }));
  }, [initialState]);

  // Fetch businesses from API (location-first via state + coordinates)
  const fetchBusinesses = async (filters?: {
    type?: string;
    state?: string;
    lga?: string;
    query?: string;
    lat?: number;
    lng?: number;
  }) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters?.type) params.append("type", filters.type);
      const useState = (filters?.state ?? initialState)?.replace(/\s+state$/i, "").trim();
      if (useState) params.append("state", useState);
      if (filters?.lga) params.append("lga", filters.lga);
      if (filters?.query) params.append("query", filters.query);
      const useLat = filters?.lat ?? initialLocation?.lat;
      const useLng = filters?.lng ?? initialLocation?.lng;
      if (useLat != null && useLng != null) {
        params.append("lat", String(useLat));
        params.append("lng", String(useLng));
      }

      const res = await fetch(`/api/business-directory/search?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch businesses");
      const data = (await res.json()) as {
        businesses: BusinessDirectoryEntry[];
        totalCount: number;
        searchedType: string;
        searchState: string;
        lastUpdated: string;
      };
      setBusinesses(data.businesses);
    } catch (error) {
      console.error("Failed to fetch businesses:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch when location or state changes
  useEffect(() => {
    fetchBusinesses({
      state: initialState,
      lat: initialLocation?.lat,
      lng: initialLocation?.lng,
    });
  }, [initialState, initialLocation?.lat, initialLocation?.lng]);

  // Handle business selection
  const handleSelectBusiness = (business: BusinessDirectoryEntry) => {
    setSelectedBusiness(business);
    onBusinessSelected?.(business);
  };

  // Handle deselect
  const handleDeselect = () => {
    setSelectedBusiness(null);
  };

  // Compute filtered businesses
  const filteredBusinesses = useMemo(() => {
    let result = [...businesses];

    // Filter by type
    if (filter.type && filter.type !== "all") {
      result = result.filter((b) => b.type === filter.type);
    }

    // Filter by state
    if (filter.state) {
      result = result.filter((b) => b.state.toLowerCase() === filter.state!.toLowerCase());
    }

    // Filter by LGA
    if (filter.lga) {
      result = result.filter((b) => b.lga.toLowerCase().includes(filter.lga!.toLowerCase()));
    }

    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.address.toLowerCase().includes(q) ||
          b.phone.includes(q) ||
          b.category.toLowerCase().includes(q)
      );
    }

    // Sort nearest distance first when coordinates exist, then emergency + rating
    result.sort((a, b) => {
      if (a.distanceKm != null && b.distanceKm != null) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.emergencyBadge && !b.emergencyBadge) return -1;
      if (!a.emergencyBadge && b.emergencyBadge) return 1;
      return (b.rating ?? 0) - (a.rating ?? 0);
    });

    return result;
  }, [businesses, filter, searchQuery]);

  // Type display name
  const getTypeDisplayName = (type: string) => {
    const names: Record<string, string> = {
      hospital: "Hospital",
      pharmacy: "Pharmacy",
      police: "Police Station",
      fire: "Fire Service",
      bank: "Bank",
      market: "Market",
      fuel_station: "Fuel Station",
      hotel: "Hotel",
      restaurant: "Restaurant",
      other: "Business",
    };
    return names[type] || type;
  };

  // Emergency badge status
  const getEmergencyStatus = (entry: BusinessDirectoryEntry) => {
    if (entry.emergencyBadge) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[8px] font-bold">
          🚨 EMERGENCY
        </span>
      );
    }
    return null;
  };

  // Rating display
  const getRatingDisplay = (rating: number | undefined) => {
    if (rating === undefined) return "";
    const stars = "★".repeat(Math.floor(rating)) + "☆".repeat(5 - Math.floor(rating));
    return (
      <span className="text-[9px] text-amber-300">
        {stars} {rating.toFixed(1)}
      </span>
    );
  };

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-cyan-300 uppercase">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            BUSINESS DIRECTORY
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[8px] text-cyan-200">
              Search
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Real businesses, hospitals, pharmacies, banks, fuel stations & emergency numbers near your coordinates
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-2 font-mono text-[9px]">
          <button
            type="button"
            onClick={() => setFilter({})}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${
              Object.keys(filter).length === 0 ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
            }`}
          >
            ALL
          </button>
          {filter.type && (
            <button
              type="button"
              onClick={() => setFilter({ type: undefined })}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-slate-400 hover:text-white"
            >
              Clear
            </button>
          )}
          {filter.state && (
            <button
              type="button"
              onClick={() => setFilter({ state: undefined })}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-slate-400 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Emergency Numbers Bar (integrated into Business Directory) */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2 font-mono text-[9px]">
        <span className="font-bold text-rose-300">🚨 EMERGENCY NUMBERS:</span>
        <a href="tel:112" className="rounded bg-rose-500/20 px-2 py-0.5 font-bold text-rose-200 hover:bg-rose-500/35">
          112 (National)
        </a>
        <a href="tel:199" className="rounded bg-rose-500/20 px-2 py-0.5 font-bold text-rose-200 hover:bg-rose-500/35">
          199 (Police/Fire)
        </a>
        <a href="tel:122" className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200 hover:bg-amber-500/35">
          122 (FRSC Road)
        </a>
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-3 mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, address or phone..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filter.type || ""}
            onChange={(e) =>
              setFilter((prev) => ({
                ...prev,
                type: e.target.value || undefined,
              }))
            }
            className="rounded-lg border border-cyan-500/40 bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="hospital">Hospital</option>
            <option value="pharmacy">Pharmacy</option>
            <option value="police">Police</option>
            <option value="fire">Fire Service</option>
            <option value="bank">Bank</option>
            <option value="market">Market</option>
            <option value="fuel_station">Fuel Station</option>
            <option value="hotel">Hotel</option>
            <option value="restaurant">Restaurant</option>
            <option value="other">Other</option>
          </select>

          <select
            value={filter.state || ""}
            onChange={(e) =>
              setFilter((prev) => ({
                ...prev,
                state: e.target.value || undefined,
              }))
            }
            className="rounded-lg border border-cyan-500/40 bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">All States</option>
            <option value="Lagos">Lagos</option>
            <option value="Anambra">Anambra</option>
            <option value="Oyo">Oyo</option>
            <option value="Kano">Kano</option>
            <option value="Ogun">Ogun</option>
            <option value="FCT">FCT Abuja</option>
            <option value="Rivers">Rivers</option>
            <option value="Cross River">Cross River</option>
          </select>
        </div>
      </div>

      {/* Businesses List */}
      <div className="space-y-3">
        {loading ? (
          <p className="text-[10px] text-slate-500 animate-pulse">
            Searching businesses...
          </p>
        ) : filteredBusinesses.length === 0 ? (
          <p className="text-[10px] text-slate-500">
            No businesses found. Try adjusting filters or search terms.
          </p>
        ) : (
          <>
            <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 ${viewMode === "map" ? "max-h-96 overflow-y-auto pr-1" : ""}`}>
            {(viewMode === "map" ? filteredBusinesses : filteredBusinesses.slice(0, 3)).map((business) => (
              <div
                key={business.id}
                onClick={() => handleSelectBusiness(business)}
                className={`rounded-xl border border-slate-800/70 bg-slate-950/80 p-3 cursor-pointer transition hover:border-cyan-400/50 ${
                  selectedBusiness?.id === business.id
                    ? "border-cyan-400 shadow-cyan-200/20"
                    : ""
                }`}
                role="button"
                tabIndex={0}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {business.emergencyBadge && (
                      <AlertTriangle
                        className="h-4 w-4 text-rose-400"
                        aria-label="Emergency service"
                      />
                    )}
                    <span className="text-[11px] font-medium text-white">
                      {business.name}
                    </span>
                  </div>
                  <div className="text-right">
                    {getEmergencyStatus(business)}
                    <span className="text-[9px] text-slate-400">
                      {business.distanceKm?.toFixed(1) || "—"} km
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-[9px] text-slate-400">{getTypeDisplayName(business.type)}</span>
                  {getRatingDisplay(business.rating)}
                </div>
                <div className="mt-1.5 text-[9px] text-slate-400">
                  {business.address}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <Phone className="h-3 w-3 text-emerald-300" />
                    <span className="text-[9px] text-emerald-300 hover:text-cyan-300">
                      {business.phone}
                    </span>
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${business.lat},${business.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                  >
                    <Navigation className="h-2.5 w-2.5" /> Directions
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* Collapsible Dropdown Toggle */}
          {filteredBusinesses.length > 3 && (
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === "list" ? "map" : "list"))}
              className="w-full rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[9px] text-cyan-200 hover:bg-cyan-500/20 transition"
            >
              {viewMode === "list"
                ? `Show all ${filteredBusinesses.length} businesses ▼`
                : `Show less ▲`}
            </button>
          )}
          </>
        )}

        {/* Selected Business Details */}
        {selectedBusiness && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/20 p-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-rose-500/20 flex items-center justify-center">
                {selectedBusiness.emergencyBadge ? (
                  <AlertTriangle className="h-6 w-6 text-rose-400" />
                ) : (
                  <MapPin className="h-6 w-6 text-cyan-400" />
                )}
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-white">
                  {selectedBusiness.name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {getTypeDisplayName(selectedBusiness.type)} · {selectedBusiness.state}
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <span className="text-[9px] font-bold text-emerald-300">Phone:</span>
                <a
                  href={`tel:${selectedBusiness.phone}`}
                  className="text-[11px] text-emerald-300 hover:text-cyan-300 underline"
                >
                  {selectedBusiness.phone}
                </a>
              </div>
              <div>
                <span className="text-[9px] font-bold text-emerald-300">Address:</span>
                <span className="text-[10px] text-slate-300">{selectedBusiness.address}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-emerald-300">Hours:</span>
                <span className="text-[10px] text-slate-300">
                  {selectedBusiness.openingHours} - {selectedBusiness.closingHours}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-emerald-300">LGA:</span>
                <span className="text-[10px] text-slate-300">{selectedBusiness.lga}</span>
              </div>
            </div>

            {selectedBusiness.emergencyBadge && (
              <div className="mt-3 pt-3 border-t border-rose-500/50">
                <p className="text-[10px] font-bold text-rose-300">
                  🚨 This is an emergency service number - available 24/7
                </p>
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-slate-800/50">
              <button
                type="button"
                onClick={() => {
                  setViewMode("list");
                  handleDeselect();
                }}
                className="w-full rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[9px] text-cyan-200 hover:bg-cyan-500/20 transition"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}