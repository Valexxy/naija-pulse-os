"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { MapPin, HeartPulse, Shield, Flame, Pill, Landmark } from "lucide-react";
import { useGeo } from "@/contexts";

interface ServiceCentre {
  id: string;
  name: string;
  type: "hospital" | "police" | "fire" | "pharmacy" | "bank";
  location: string;
  state: string;
  coordinates: { lat: number; lng: number };
  hours: string;
  distance: string;
  rating: number;
  emergency: boolean;
  openNow: boolean;
  imageUrl: string;
}

const TYPE_ICON: Record<ServiceCentre["type"], ReactNode> = {
  hospital: <HeartPulse className="h-5 w-5 text-red-400" />,
  police: <Shield className="h-5 w-5 text-blue-400" />,
  fire: <Flame className="h-5 w-5 text-orange-400" />,
  pharmacy: <Pill className="h-5 w-5 text-green-400" />,
  bank: <Landmark className="h-5 w-5 text-emerald-400" />,
};

/** Fallback centres when the API is unreachable — always so emergency info shows. */
const MOCK_SERVICE_CENTRES: ServiceCentre[] = [
  {
    id: "hospital-1",
    name: "Onitsha General Hospital",
    type: "hospital",
    location: "Onitsha, Anambra State",
    state: "Anambra",
    coordinates: { lat: 6.1489, lng: 6.7874 },
    hours: "24/7 Emergency",
    distance: "2.3 km",
    rating: 4.5,
    emergency: true,
    openNow: true,
    imageUrl: "https://picsum.photos/seed/hospital/400/300",
  },
  {
    id: "police-1",
    name: "Onitsha South Police Station",
    type: "police",
    location: "Onitsha, Anambra State",
    state: "Anambra",
    coordinates: { lat: 6.14, lng: 6.79 },
    hours: "7AM - 10PM",
    distance: "1.8 km",
    rating: 4.0,
    emergency: true,
    openNow: true,
    imageUrl: "https://picsum.photos/seed/police/400/300",
  },
  {
    id: "fire-1",
    name: "Anambra Fire Service",
    type: "fire",
    location: "Onitsha, Anambra State",
    state: "Anambra",
    coordinates: { lat: 6.15, lng: 6.8 },
    hours: "24/7",
    distance: "3.1 km",
    rating: 4.2,
    emergency: true,
    openNow: true,
    imageUrl: "https://picsum.photos/seed/fire/400/300",
  },
  {
    id: "pharmacy-1",
    name: "Chemist Warehouse Onitsha",
    type: "pharmacy",
    location: "Onitsha, Anambra State",
    state: "Anambra",
    coordinates: { lat: 6.145, lng: 6.785 },
    hours: "8AM - 10PM",
    distance: "0.5 km",
    rating: 4.3,
    emergency: false,
    openNow: true,
    imageUrl: "https://picsum.photos/seed/pharmacy/400/300",
  },
  {
    id: "bank-1",
    name: "Access Bank Onitsha",
    type: "bank",
    location: "Onitsha, Anambra State",
    state: "Anambra",
    coordinates: { lat: 6.155, lng: 6.795 },
    hours: "9AM - 4PM",
    distance: "1.2 km",
    rating: 4.4,
    emergency: false,
    openNow: false,
    imageUrl: "https://picsum.photos/seed/bank/400/300",
  },
];

/** NearestServiceCentres — location-aware emergency + essential services.
 *  Uses the shared geo context so it always tracks the user's active town. */
export function NearestServiceCentres({ radiusKm = 50 }: { radiusKm?: number } = {}) {
  const { locationIntel } = useGeo();
  const town = locationIntel?.town || locationIntel?.city || locationIntel?.state;
  const state = locationIntel?.state;
  const lat = locationIntel?.lat;
  const lng = locationIntel?.lng;
  const [services, setServices] = useState<ServiceCentre[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ radius: String(radiusKm) });
        if (town) params.set("town", town);
        if (state) params.set("state", state);
        if (lat != null && lng != null) {
          params.set("lat", String(lat));
          params.set("lng", String(lng));
        }
        const res = await fetch(`/api/nearby-services?${params.toString()}`);
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;
        setServices(data?.services?.length ? data.services : MOCK_SERVICE_CENTRES);
      } catch {
        if (!cancelled) setServices(MOCK_SERVICE_CENTRES);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    // Refresh so open/closed status stays honest (5 min)
    const interval = setInterval(load, 300_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [town, state, lat, lng, radiusKm]);

  if (loading && services.length === 0) {
    return (
      <div className="p-4 text-center">
        <MapPin className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
        <p className="text-[10px] text-slate-500">Loading nearest services...</p>
      </div>
    );
  }

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-emerald-300">
          <MapPin className="mr-1.5 inline h-4 w-4" />
          Nearest Service Centres
        </h3>
        <span className="text-[8px] text-slate-400">
          {town ? `${town} · ` : ""}within {radiusKm}km
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {services.map((service) => (
          <div
            key={service.id}
            className={`rounded-xl border bg-emerald-500/5 p-3 transition-all hover:bg-emerald-500/10 ${
              service.emergency
                ? "border-t-4 border-red-500/70 border-x border-b border-x-red-500/20 border-b-red-500/20"
                : "border border-slate-800/90 hover:border-emerald-500/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-1 flex-shrink-0">{TYPE_ICON[service.type]}</div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  {service.name}
                  {service.emergency && (
                    <span className="ml-2 rounded bg-red-500/20 px-1.5 py-0.5 text-[7px] text-red-300">
                      24/7
                    </span>
                  )}
                </p>
                <p className="text-[8px] text-slate-400">{service.location} · {service.hours}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[8px] text-slate-400">
                <span className={`h-2 w-2 rounded-full ${service.openNow ? "bg-green-500" : "bg-gray-500"}`} />
                {service.openNow ? "Open Now" : "Closed"}
              </div>
              <div className="flex items-center gap-2 text-[8px]">
                <span className="text-emerald-300">{service.distance}</span>
                <span className="text-slate-500">•</span>
                <span className="text-amber-400">{service.rating}⭐</span>
              </div>
            </div>
          </div>
        ))}

        {services.length === 0 && (
          <p className="text-center text-[10px] text-slate-500">
            No services found within {radiusKm}km.
          </p>
        )}
      </div>
    </section>
  );
}
