"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export interface BusinessDirectoryEntry {
  id: string;
  name: string;
  type: "hospital" | "clinic" | "pharmacy" | "market" | "shop" | "bank" | "police" | "fire" | "hotel" | "restaurant" | "other";
  state: string;
  lga: string;
  coordinates: { lat: number; lng: number };
  address: string;
  phone: string;
  openingHours: {
    open: string; // e.g., "08:00"
    close: string; // e.g., "18:00"
    isOpenNow: boolean;
    days: string[]; // e.g., ["Monday", "Tuesday", ...]
  };
  distanceKm: number;
  rating?: number;
  reviews?: number;
  website?: string;
  emergencyCategory?: "life-saving" | "critical" | "urgent" | "routine";
}

export interface BusinessSearchFilters {
  type?: BusinessDirectoryEntry["type"];
  state?: string;
  lga?: string;
  query?: string; // Free text search
  maxDistanceKm?: number;
}

export interface UseBusinessDirectoryResult {
  businesses: BusinessDirectoryEntry[];
  loading: boolean;
  error: string | null;
  lastSearch: string | null;
  search: (filters: BusinessSearchFilters) => Promise<void>;
  clearResults: () => void;
}

export function useBusinessDirectory(): UseBusinessDirectoryResult {
  const [businesses, setBusinesses] = useState<BusinessDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSearch, setLastSearch] = useState<string | null>(null);
  const router = useRouter();

  const search = async (filters: BusinessSearchFilters) => {
    setLoading(true);
    setError(null);
    setLastSearch(`${filters.type || "all"} @ ${filters.state || "all"}`);

    try {
      const res = await fetch(
        `/api/business-directory/search?type=${encodeURIComponent(
          filters.type || "all"
        )}&state=${encodeURIComponent(filters.state || "")}&lga=${encodeURIComponent(
          filters.lga || ""
        )}&query=${encodeURIComponent(filters.query || "")}&maxDistanceKm=${filters.maxDistanceKm ||
          50}`
      );

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      setBusinesses(data.businesses || []);
      setError(null);
    } catch (err: any) {
      console.error("Business directory search error:", err);
      setError(err?.message || "Failed to search businesses");
      // Show fallback businesses for the area
      setBusinesses(generateFallbackBusinesses(filters.state || "Anambra"));
    } finally {
      setLoading(false);
    }
  };

  const clearResults = () => {
    setBusinesses([]);
    setLastSearch(null);
  };

  // Auto-search on mount based on current location context
  useEffect(() => {
    // Could auto-search based on viewport or user location
    return;
  }, []);

  return {
    businesses,
    loading,
    error,
    lastSearch,
    search,
    clearResults,
  };
}

function generateFallbackBusinesses(state: string): BusinessDirectoryEntry[] {
  const stateBusinesses: Record<string, BusinessDirectoryEntry[]> = {
    Anambra: [
      {
        id: "h-001",
        name: "Relief Market Primary Hospital",
        type: "hospital",
        state: "Anambra",
        lga: "Ogbaru",
        coordinates: { lat: 6.1667, lng: 6.7833 },
        address: " Relief Market, Onitsha-Enugu Expressway, Ogbaru",
        phone: "07034567890",
        openingHours: {
          open: "00:00",
          close: "23:59",
          isOpenNow: true,
          days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        },
        distanceKm: 3.2,
        rating: 4.2,
        reviews: 89,
        emergencyCategory: "life-saving",
      },
      {
        id: "c-001",
        name: "Ogbaru Community Clinic",
        type: "clinic",
        state: "Anambra",
        lga: "Ogbaru",
        coordinates: { lat: 6.1833, lng: 6.8167 },
        address: "Plot 45, Ogbaru Main Market, Onitsha",
        phone: "08012345678",
        openingHours: {
          open: "07:00",
          close: "17:00",
          isOpenNow: false,
          days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        },
        distanceKm: 4.1,
        rating: 4.5,
        reviews: 43,
      },
      {
        id: "b-001",
        name: "First Bank Ogbaru",
        type: "bank",
        state: "Anambra",
        lga: "Ogbaru",
        coordinates: { lat: 6.2000, lng: 6.8500 },
        address: "First Avenue, Ogbaru Town",
        phone: "0188899900",
        openingHours: {
          open: "08:00",
          close: "16:00",
          isOpenNow: false,
          days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        },
        distanceKm: 5.0,
        rating: 4.1,
      },
    ],
    Lagos: [
      {
        id: "h-002",
        name: "General Hospital Lagos",
        type: "hospital",
        state: "Lagos",
        lga: "Ikeja",
        coordinates: { lat: 6.5244, lng: 3.3792 },
        address: "Ikeja GRA, Lagos",
        phone: "016234567",
        openingHours: {
          open: "00:00",
          close: "24:00",
          isOpenNow: true,
          days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        },
        distanceKm: 0.5,
        rating: 4.8,
        reviews: 234,
        emergencyCategory: "life-saving",
      },
    ],
  };

  return stateBusinesses[state] || [];
}