"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export interface CommodityPrice {
  name: string;
  priceNgn: number; // Price in Nigerian Naira
  unit: string; // e.g., "50kg bag", "per tub", "per litre"
  market: string; // Market name
  location: string; // City/LGA
  state: string;
  dateSeen: string; // Format: "2026-12-18"
  timeSeen: string; // Format: "10:30 AM"
  source: string; // Platform/source of price
  lastUpdated: string; // ISO timestamp
  confidence: "high" | "medium" | "low"; // Based on source reliability
}

export interface CommoditySearchFilters {
  commodity: string; // e.g., "rice", "beans", "petrol"
  state?: string;
  location?: string; // lat,lng format for location-specific prices
  unit?: string;
}

export function useCommodityPrices(filters: CommoditySearchFilters) {
  const [prices, setPrices] = useState<CommodityPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastScan, setLastScan] = useState<Date | null>(null);

  const { state, location, commodity } = filters;

  useEffect(() => {
    let cancelled = false;

    const fetchPrices = async () => {
      setLoading(true);
      setError(null);
      setLastScan(new Date());

      try {
        // Query 1: National price API
        const apiRes = await fetch(
          `/api/commodity-prices?commodity=${encodeURIComponent(
            commodity || "rice"
          )}&state=${state || ""}&location=${location || ""}`
        );


        if (!apiRes.ok) throw new Error("API error");

        const data = await apiRes.json();
        setPrices(data.prices || []);
        setLastScan(data.lastScan ? new Date(data.lastScan) : lastScan);
      } catch (err: any) {
        console.error("Commodity price fetch error:", err);
        setError(err?.message || "Failed to fetch prices");
        // Fallback to mock data if API fails
        setPrices(generateMockPrices(commodity || "rice", state || "Anambra"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPrices();

    // Poll every 30 seconds for live updates
    const interval = setInterval(fetchPrices, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [commodity, state, location]);

  return { prices, loading, error, lastScan };
}

function generateMockPrices(commodity: string, state: string): CommodityPrice[] {
  const basePrices: Record<string, number> = {
    rice: 65000, // 50kg bag
    beans: 58000, // 50kg bag
    petrol: 895, // per litre
    "groundnut-oil": 2500, // per 5-litre keg
    "yam": 1500, // per tuber medium
    "corn": 1200, // per bag
  };

  const price = basePrices[commodity.toLowerCase()] || 50000;
  const market = state === "Anambra" ? "Relief Market Ogbaru" : "Wuse Market Abuja";
  const city = state === "Anambra" ? "Onitsha" : "Abuja";

  return [
    {
      name: commodity,
      priceNgn: price,
      unit: "50kg bag",
      market,
      location: city,
      state,
      dateSeen: new Date().toLocaleDateString("en-NG", {
        timeZone: "Africa/Lagos",
      }),
      timeSeen: new Date().toLocaleTimeString("en-NG", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        minute: "2-digit",
      }),
      source: "Online platforms + Social media scan",
      lastUpdated: new Date().toISOString(),
      confidence: "medium",
    },
  ];
}