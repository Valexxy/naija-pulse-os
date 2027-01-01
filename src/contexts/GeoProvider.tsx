"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { LocationIntelData } from "@/components/LocalFirstIntelCard";

interface GeoContextType {
  geoLabel: string;
  setGeoLabel: (label: string) => void;
  geoLoading: boolean;
  setGeoLoading: (loading: boolean) => void;
  locationIntel: LocationIntelData | null;
  setLocationIntel: (intel: LocationIntelData | null) => void;
  intelLoading: boolean;
  setIntelLoading: (loading: boolean) => void;
  intelSourceLabel: string;
  setIntelSourceLabel: (label: string) => void;
  activeCityId: string;
  setActiveCityId: (id: string) => void;
  requestDeviceLocation: (onDone?: () => void, isManualClick?: boolean) => void;
  fetchLocationIntel: (
    params: { lat?: number; lng?: number; q?: string; state?: string },
    label: string,
    persist?: boolean
  ) => Promise<void>;
}

const GeoContext = createContext<GeoContextType | undefined>(undefined);

export function GeoProvider({ children }: { children: ReactNode }) {
  const [geoLabel, setGeoLabel] = useState<string>("Detecting...");
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [locationIntel, setLocationIntel] = useState<LocationIntelData | null>(null);
  const [intelLoading, setIntelLoading] = useState<boolean>(false);
  const [intelSourceLabel, setIntelSourceLabel] = useState<string>("LOCATING...");
  const [activeCityId, setActiveCityId] = useState<string>("");

  const fetchLocationIntel = async (
    params: { lat?: number; lng?: number; q?: string; state?: string },
    label: string,
    persist = false
  ) => {
    setIntelLoading(true);
    setIntelSourceLabel(label);
    try {
      const qs = new URLSearchParams();
      if (params.lat !== undefined && params.lng !== undefined) {
        qs.set("lat", String(params.lat));
        qs.set("lng", String(params.lng));
      }
      if (params.q) qs.set("q", params.q);
      if (params.state) qs.set("state", params.state);
      const res = await fetch(`/api/location-intel?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as LocationIntelData;
        setLocationIntel(data);
        const townLabel = data.town || data.city;
        const headerParts = [townLabel, data.lga, data.state]
          .filter(Boolean)
          .filter((v, i, arr) => arr.indexOf(v) === i);
        if (headerParts.length > 0) setGeoLabel(headerParts.join(" · "));
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem("naija_pulse_location_intel_v1", JSON.stringify(data));
          } catch {}
        }
        if (persist && typeof window !== "undefined") {
          localStorage.setItem(
            "naija_pulse_location",
            JSON.stringify({ lat: data.lat, lng: data.lng, label, state: data.state })
          );
          const deepUrl = `/?lat=${data.lat.toFixed(6)}&lng=${data.lng.toFixed(6)}`;
          window.history.replaceState(null, "", deepUrl);
        }
      }
    } finally {
      setIntelLoading(false);
    }
  };

  const resolveBrowserIpLocation = async () => {
    try {
      const res = await Promise.any([
        fetch("https://ipwho.is/", { signal: AbortSignal.timeout(2500) }).then(async (r) => {
          if (!r.ok) throw new Error("ipwhois");
          const j = (await r.json()) as {
            success?: boolean;
            latitude?: number;
            longitude?: number;
            city?: string;
            region?: string;
          };
          if (!j.success || typeof j.latitude !== "number" || typeof j.longitude !== "number") throw new Error("bad");
          return j;
        }),
        fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(2500) }).then(async (r) => {
          if (!r.ok) throw new Error("ipapi");
          const j = (await r.json()) as {
            latitude?: number;
            longitude?: number;
            city?: string;
            region?: string;
          };
          if (typeof j.latitude !== "number" || typeof j.longitude !== "number") throw new Error("bad");
          return j;
        }),
      ]);
      await fetchLocationIntel(
        { lat: res.latitude, lng: res.longitude },
        `AUTO IP: ${(res.city || res.region || "LOCAL").toUpperCase()}`
      );
      return true;
    } catch {
      return false;
    }
  };

  const requestDeviceLocation = (
    onDone?: () => void,
    isManualClick = false
  ) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (isManualClick) {
        // toast would be pushed via a callback or context
        console.warn("GPS UNAVAILABLE: Browser blocked device location");
      }
      onDone?.();
      return;
    }

    const handleSuccess = async (pos: GeolocationPosition) => {
      const accM = Math.round(pos.coords.accuracy || 0);
      const label =
        accM > 0 && accM <= 150
          ? `DEVICE GPS (±${accM}m)`
          : accM > 150
            ? `WI-FI ESTIMATE (±${(accM / 1000).toFixed(1)}km)`
            : "DEVICE LOCATION";
      try {
        await fetchLocationIntel(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          label,
          true
        );
        const res = await fetch(
          `/api/geo?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
        );
        const d = (await res.json()) as { nearestNodeId?: string };
        if (d.nearestNodeId) setActiveCityId(d.nearestNodeId);
        if (isManualClick) {
          console.log("DEVICE LOCKED:", `Synced from your device (${label})`);
        }
      } catch {
        // ignore transient network/HMR fetch errors
      } finally {
        onDone?.();
      }
    };

    let settled = false;
    let bestAccuracy = Infinity;
    let watchId: number | null = null;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;

    const finishWatch = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      if (!settled) {
        settled = true;
        onDone?.();
      }
    };

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = pos.coords.accuracy || 9999;
        if (acc < bestAccuracy) {
          bestAccuracy = acc;
          handleSuccess(pos);
        }
        if (acc <= 25) {
          finishWatch();
        }
      },
      () => {
        finishWatch();
        navigator.geolocation.getCurrentPosition(
          handleSuccess,
          (err) => {
            if (isManualClick) {
              console.warn(
                "LOCATION PERMISSION NEEDED",
                err.code === 1
                  ? "Allow Location permission in browser address bar or pick your State"
                  : "Device location timed out — pick your State above"
              );
            } else {
              fetch("/api/beacondb")
                .then((r) => (r.ok ? r.json() : null))
                .then(
                  (
                    bd: {
                      beaconLocation?: { lat: number; lng: number; accuracy: number } | null;
                    } | null
                  ) => {
                    if (bd?.beaconLocation) {
                      fetchLocationIntel(
                        { lat: bd.beaconLocation.lat, lng: bd.beaconLocation.lng },
                        `BEACONDB (±${(bd.beaconLocation.accuracy / 1000).toFixed(1)}km)`
                      );
                    } else {
                      void resolveBrowserIpLocation().then((ok) => {
                        if (!ok) {
                          void fetchLocationIntel(
                            { lat: 9.0765, lng: 7.3986 },
                            "NIGERIA CENTER — CLICK GPS OR PICK STATE"
                          );
                        }
                      });
                    }
                  }
                )
                .catch(() => {
                  void resolveBrowserIpLocation().then((ok) => {
                    if (!ok) {
                      void fetchLocationIntel(
                        { lat: 9.0765, lng: 7.3986 },
                        "NIGERIA CENTER — CLICK GPS OR PICK STATE"
                      );
                    }
                  });
                });
            }
            onDone?.();
          },
          { enableHighAccuracy: isManualClick, maximumAge: isManualClick ? 0 : 60000, timeout: 6000 }
        );
      },
      { enableHighAccuracy: true, maximumAge: isManualClick ? 0 : 60000, timeout: isManualClick ? 12000 : 5500 }
    );

    stopTimer = setTimeout(finishWatch, 5500);
  };

  // Load shared URL deep-link or saved location on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qLat = parseFloat(sp.get("lat") ?? "");
      const qLng = parseFloat(sp.get("lng") ?? "");
      const qState = sp.get("state")?.trim();
      const qPlace = sp.get("q")?.trim();
      if (!Number.isNaN(qLat) && !Number.isNaN(qLng)) {
        fetchLocationIntel({ lat: qLat, lng: qLng }, "SHARED PINPOINT LINK");
        return;
      }
      if (qState) {
        fetchLocationIntel({ state: qState }, `SHARED STATE: ${qState.toUpperCase()}`);
        return;
      }
      if (qPlace) {
        fetchLocationIntel({ q: qPlace }, `SHARED: ${qPlace.toUpperCase()}`);
        return;
      }
    }
    let hasSaved = false;
    try {
      const cachedFull = localStorage.getItem("naija_pulse_location_intel_v1");
      if (cachedFull) {
        const fullParsed = JSON.parse(cachedFull) as LocationIntelData;
        if (fullParsed?.state && typeof fullParsed.lat === "number") {
          setLocationIntel(fullParsed);
          setGeoLabel([fullParsed.town || fullParsed.city, fullParsed.lga, fullParsed.state].filter(Boolean).join(" · "));
        }
      }
      const saved = localStorage.getItem("naija_pulse_location");
      if (saved) {
        const parsed = JSON.parse(saved) as { lat: number; lng: number; label?: string };
        if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
          hasSaved = true;
          fetchLocationIntel(
            { lat: parsed.lat, lng: parsed.lng },
            parsed.label || "SAVED DEVICE LOCATION"
          );
        }
      }
    } catch {}
    if (!hasSaved) {
      // Immediately resolve user's real city/state via browser IP while GPS refines to street level
      void resolveBrowserIpLocation();
    }
    requestDeviceLocation(undefined, false);
  }, []);

  return (
    <GeoContext.Provider
      value={{
        geoLabel,
        setGeoLabel,
        geoLoading,
        setGeoLoading,
        locationIntel,
        setLocationIntel,
        intelLoading,
        setIntelLoading,
        intelSourceLabel,
        setIntelSourceLabel,
        activeCityId,
        setActiveCityId,
        requestDeviceLocation,
        fetchLocationIntel,
      }}
    >
      {children}
    </GeoContext.Provider>
  );
}

export function useGeo() {
  const ctx = useContext(GeoContext);
  if (!ctx) throw new Error("useGeo must be used within GeoProvider");
  return ctx;
}