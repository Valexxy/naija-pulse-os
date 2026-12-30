import { NextRequest, NextResponse } from "next/server";
import { createBoundedCache } from "@/lib/resilient-fetch";
import {
  verifyAndAggregateLiveEvents,
  type AuthenticSocialEvent,
} from "@/lib/event-authenticity-engine";

export const dynamic = "force-dynamic";

export type LiveSocialEvent = AuthenticSocialEvent;

export interface EventVenue {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  address: string;
}

interface EventsPayload {
  state: string;
  town: string;
  liveCount: number;
  upcomingCount: number;
  events: LiveSocialEvent[];
  venues: EventVenue[];
  updatedAt: string;
}

const eventsCache = createBoundedCache<EventsPayload>(80, 180_000);

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawState = (searchParams.get("state") || "Lagos").replace(/\s+state$/i, "").trim();
  const rawTown = (searchParams.get("town") || rawState).trim();
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");

  const cacheKey = `${rawState.toLowerCase()}:${rawTown.toLowerCase()}:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = eventsCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  const locationLabel =
    rawTown && rawTown.toLowerCase() !== rawState.toLowerCase()
      ? `${rawTown}, ${rawState}`
      : `${rawState}, Nigeria`;

  const geoapifyKey = process.env.GEOAPIFY_API_KEY;
  const venuePromise = geoapifyKey
    ? fetch(
        `https://api.geoapify.com/v2/places?categories=entertainment,catering.bar,catering.restaurant,sport.stadium&filter=circle:${lng},${lat},10000&bias=proximity:${lng},${lat}&limit=12&apiKey=${geoapifyKey}`,
        { signal: AbortSignal.timeout(4000), cache: "no-store" }
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    : Promise.resolve(null);

  const [events, venueRes] = await Promise.all([
    verifyAndAggregateLiveEvents({
      state: rawState,
      town: rawTown,
      lat,
      lng,
    }),
    venuePromise,
  ]);

  const venues: EventVenue[] = [];
  if (Array.isArray(venueRes?.features)) {
    const seenVenues = new Set<string>();
    for (const f of venueRes.features as Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: { place_id?: string; name?: string; categories?: string[]; address_line2?: string };
    }>) {
      const name = f.properties?.name?.trim();
      const coords = f.geometry?.coordinates;
      if (!name || !coords || seenVenues.has(name.toLowerCase())) continue;
      seenVenues.add(name.toLowerCase());
      const [vLng, vLat] = coords;
      const cat = f.properties?.categories?.[0]?.split(".").pop()?.replace(/_/g, " ").toUpperCase() || "VENUE";
      venues.push({
        id: `venue-${f.properties?.place_id ?? venues.length}`,
        name,
        category: cat,
        distanceKm: haversineKm(lat, lng, vLat, vLng),
        address: f.properties?.address_line2 || locationLabel,
      });
    }
    venues.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  const payload: EventsPayload = {
    state: rawState,
    town: rawTown,
    liveCount: events.filter((e) => e.status === "LIVE NOW").length,
    upcomingCount: events.filter((e) => e.status === "UPCOMING").length,
    events,
    venues: venues.slice(0, 8),
    updatedAt: new Date().toISOString(),
  };

  eventsCache.set(cacheKey, payload);
  return NextResponse.json(payload);
}
