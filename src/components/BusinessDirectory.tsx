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
  Globe2,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
  ExternalLink,
} from "lucide-react";
import { useEffect, useState, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts";
import { celebrateXp } from "@/lib/xp-engine";

interface BusinessDirectoryEntry {
  id: string;
  name: string;
  type:
    | "hospital"
    | "pharmacy"
    | "police"
    | "fire"
    | "bank"
    | "market"
    | "fuel_station"
    | "hotel"
    | "restaurant"
    | "tech_digital"
    | "food_kitchen"
    | "fashion_thrift"
    | "logistics"
    | "freelance"
    | "other";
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
  isShopFree?: boolean;
  ownerHandle?: string;
  whatsappOrLink?: string;
  serviceArea?: string;
  cacNumber?: string;
  legalBadge?: string;
  source?: "community" | "osm" | "nominatim" | "verified_seed";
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
  const { user, setUser } = useAuth();
  const [businesses, setBusinesses] = useState<BusinessDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<"local" | "worldwide">("local");
  const [filter, setFilter] = useState<{
    type?: string;
    state?: string;
    lga?: string;
    query?: string;
  }>({});
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessDirectoryEntry | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [searchQuery, setSearchQuery] = useState("");

  // Registration Modal state (logged-in users only)
  const [regOpen, setRegOpen] = useState(false);
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState("");
  const [regName, setRegName] = useState("");
  const [regType, setRegType] = useState<BusinessDirectoryEntry["type"]>("tech_digital");
  const [regCategory, setRegCategory] = useState("Digital / Tech Services");
  const [regShopFree, setRegShopFree] = useState(true);
  const [regServiceArea, setRegServiceArea] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regLink, setRegLink] = useState("");
  const [regHours, setRegHours] = useState("8:00 AM");
  const [regCloseHours, setRegCloseHours] = useState("7:00 PM");
  const [regPromo, setRegPromo] = useState("");
  const [regPriceFrom, setRegPriceFrom] = useState("");
  const [regDelivery, setRegDelivery] = useState("Pickup + Same-Day Delivery");
  const [regCac, setRegCac] = useState("");
  const [regLegal, setRegLegal] = useState(false);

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
      params.append("scope", scope);
      if (filters?.type) params.append("type", filters.type);
      const useState = (filters?.state ?? initialState)?.replace(/\s+state$/i, "").trim();
      if (useState && scope !== "worldwide") params.append("state", useState);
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

  // Fetch when location, state, or worldwide scope changes
  useEffect(() => {
    fetchBusinesses({
      state: initialState,
      lat: initialLocation?.lat,
      lng: initialLocation?.lng,
    });
  }, [initialState, initialLocation?.lat, initialLocation?.lng, scope]);

  const handleRegisterSubmit = async () => {
    if (!user) {
      setRegError("Please sign in at the top of the dashboard to list your business.");
      return;
    }
    setRegError("");
    setRegBusy(true);
    try {
      const cleanState = (initialState || "Anambra").replace(/\s+state$/i, "").trim();
      const res = await fetch("/api/business-directory/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          type: regType,
          category: regCategory,
          isShopFree: regShopFree,
          serviceArea: regServiceArea || cleanState,
          address: regShopFree ? undefined : regAddress,
          phone: regPhone,
          whatsappOrLink: regLink || undefined,
          openingHours: regHours,
          closingHours: regCloseHours,
          promoOffer: regPromo || undefined,
          priceFrom: regPriceFrom || undefined,
          deliveryOption: regDelivery || undefined,
          state: cleanState,
          lga: regServiceArea || cleanState,
          lat: initialLocation?.lat,
          lng: initialLocation?.lng,
          cacNumber: regCac || undefined,
          legalAttested: regLegal,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        entry?: BusinessDirectoryEntry;
        xp?: number;
      };
      if (!res.ok || !json.success || !json.entry) {
        setRegError(json.error || "Could not publish listing");
        return;
      }
      setBusinesses((prev) => [json.entry!, ...prev]);
      if (typeof json.xp === "number" && user) {
        setUser({ ...user, xp: json.xp });
      }
      void celebrateXp(false);
      setRegSuccess("Listed worldwide! +30 XP added to your account.");
      setRegName("");
      setRegPhone("");
      setRegLink("");
      setRegAddress("");
      setRegCac("");
      setRegLegal(false);
      setTimeout(() => {
        setRegOpen(false);
        setRegSuccess("");
      }, 1300);
    } catch {
      setRegError("Network error while listing business");
    } finally {
      setRegBusy(false);
    }
  };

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

    // Filter by state (skip when viewing worldwide community)
    if (filter.state && scope !== "worldwide") {
      result = result.filter(
        (b) => b.source === "community" || b.state.toLowerCase() === filter.state!.toLowerCase()
      );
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
      tech_digital: "Tech & Digital",
      food_kitchen: "Home Kitchen / Food",
      fashion_thrift: "Fashion & Thrift",
      logistics: "Logistics / Dispatch",
      freelance: "Freelance / Creative",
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

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
          <button
            type="button"
            onClick={() => setScope("local")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              scope === "local"
                ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            <MapPin className="h-3 w-3" />
            NEAR ME
          </button>
          <button
            type="button"
            onClick={() => {
              setScope("worldwide");
              setFilter((prev) => ({ ...prev, state: undefined }));
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              scope === "worldwide"
                ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            <Globe2 className="h-3 w-3" />
            WORLDWIDE
          </button>
          <button
            type="button"
            onClick={() => {
              setRegError("");
              setRegSuccess("");
              setRegOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200 hover:bg-emerald-500/30"
          >
            <Plus className="h-3 w-3" />
            LIST MY BUSINESS (+30 XP)
          </button>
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
            <option value="tech_digital">⚡ Tech &amp; Digital (Shop-Free)</option>
            <option value="food_kitchen">🍲 Home Kitchen / Food Plug</option>
            <option value="fashion_thrift">👕 Fashion &amp; Thrift Plug</option>
            <option value="logistics">🛵 Logistics / Dispatch</option>
            <option value="freelance">🎨 Freelance / Media</option>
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
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[9px] text-slate-400">{getTypeDisplayName(business.type)}</span>
                  {business.isShopFree && (
                    <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-mono text-[8px] font-bold text-fuchsia-200">
                      🛍️ SHOP-FREE
                    </span>
                  )}
                  {business.legalBadge && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[8px] text-emerald-300">
                      {business.legalBadge}
                    </span>
                  )}
                  {business.ownerHandle && (
                    <span className="font-mono text-[8px] text-cyan-300">{business.ownerHandle}</span>
                  )}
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
              {selectedBusiness.whatsappOrLink && (
                <a
                  href={selectedBusiness.whatsappOrLink.startsWith("http") ? selectedBusiness.whatsappOrLink : `https://${selectedBusiness.whatsappOrLink}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <ExternalLink className="h-3 w-3" />
                  OPEN WHATSAPP / STOREFRONT
                </a>
              )}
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

      {regOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
            <div className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-[#080d1e] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-sm font-bold uppercase text-emerald-300">
                  <Sparkles className="mr-1.5 inline h-4 w-4" />
                  List Your Business / Hustle Worldwide
                </h4>
                <button type="button" onClick={() => setRegOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                Built for physical shops AND young founders without a shop. Logged-in users earn +30 XP!
              </p>

              {!user ? (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 font-mono text-[10px] text-amber-200">
                  🔒 Sign in at the top of the dashboard to list your business &amp; publish it worldwide.
                </div>
              ) : (
                <div className="mt-3 space-y-2.5 font-mono text-[10px]">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Business or Brand Name *"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <select
                      value={regType}
                      onChange={(e) => {
                        const v = e.target.value as BusinessDirectoryEntry["type"];
                        setRegType(v);
                        setRegCategory(getTypeDisplayName(v));
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-cyan-200 focus:border-emerald-400 focus:outline-none"
                    >
                      <option value="tech_digital">⚡ Tech &amp; Digital (Shop-Free)</option>
                      <option value="food_kitchen">🍲 Home Kitchen / Food Plug</option>
                      <option value="fashion_thrift">👕 Fashion &amp; Thrift Plug</option>
                      <option value="logistics">🛵 Logistics / Dispatch</option>
                      <option value="freelance">🎨 Freelance / Creative</option>
                      <option value="restaurant">🍽️ Restaurant / Cafe</option>
                      <option value="pharmacy">💊 Pharmacy</option>
                      <option value="market">🛒 Market / Store</option>
                      <option value="other">🏢 Other Legitimate Business</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-fuchsia-200">
                    <input
                      type="checkbox"
                      checked={regShopFree}
                      onChange={(e) => setRegShopFree(e.target.checked)}
                      className="accent-fuchsia-400"
                    />
                    <span>
                      <strong>I don&apos;t have a physical shop</strong> (Online / Mobile / Home-Based — NDPA hides personal address)
                    </span>
                  </label>

                  {regShopFree ? (
                    <input
                      type="text"
                      value={regServiceArea}
                      onChange={(e) => setRegServiceArea(e.target.value)}
                      placeholder={`Service Area (e.g. ${initialState || "Anambra"} & Nationwide Delivery) *`}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  ) : (
                    <input
                      type="text"
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                      placeholder="Shop / Office Street Address *"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="Business Phone / WhatsApp *"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={regLink}
                      onChange={(e) => setRegLink(e.target.value)}
                      placeholder="IG / Website / wa.me Link (optional)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={regHours}
                      onChange={(e) => setRegHours(e.target.value)}
                      placeholder="Open Time (e.g. 8:00 AM)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={regCloseHours}
                      onChange={(e) => setRegCloseHours(e.target.value)}
                      placeholder="Close Time (e.g. 7:00 PM)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={regPromo}
                      onChange={(e) => setRegPromo(e.target.value)}
                      placeholder="Sales Promo / Deal (e.g. 10% off today)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={regPriceFrom}
                      onChange={(e) => setRegPriceFrom(e.target.value)}
                      placeholder="Price From (e.g. From ₦2,500)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={regDelivery}
                      onChange={(e) => setRegDelivery(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-cyan-200 focus:border-emerald-400 focus:outline-none"
                    >
                      <option value="Pickup + Same-Day Delivery">🛵 Pickup + Same-Day Delivery</option>
                      <option value="Nationwide Delivery">📦 Nationwide Delivery</option>
                      <option value="Online / Instant Digital">⚡ Online / Instant Digital</option>
                      <option value="Walk-in / In-Person">🏬 Walk-in / In-Person</option>
                      <option value="24/7 Emergency / On-Call">🚨 24/7 On-Call</option>
                    </select>
                    <input
                      type="text"
                      value={regCac}
                      onChange={(e) => setRegCac(e.target.value)}
                      placeholder="CAC BN/RC No. (optional badge)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-[9px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={regLegal}
                      onChange={(e) => setRegLegal(e.target.checked)}
                      className="mt-0.5 accent-emerald-400"
                    />
                    <span>
                      <ShieldCheck className="mr-1 inline h-3 w-3 text-emerald-400" />
                      I confirm this listing is a legitimate business/service, complies with Nigerian law (NDPA 2023 / CAMA / NAFDAC where applicable), and contains no prohibited or fraudulent items.
                    </span>
                  </label>

                  {regError && <p className="text-[10px] text-rose-400">{regError}</p>}
                  {regSuccess && <p className="text-[10px] font-bold text-emerald-300">{regSuccess}</p>}

                  <button
                    type="button"
                    disabled={regBusy}
                    onClick={() => void handleRegisterSubmit()}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 font-bold text-slate-950 transition hover:opacity-90 disabled:opacity-50"
                  >
                    {regBusy ? "PUBLISHING..." : "PUBLISH BUSINESS WORLDWIDE (+30 XP)"}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}