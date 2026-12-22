/* shim for twMerge without tailwindcss plugin - fallback */
import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export function formatCoordinate(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function generateId(prefix: string = ""): string {
  return `${prefix}${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function calculateRelevance(
  userLat: number,
  userLng: number,
  itemLat: number,
  itemLng: number,
  maxRadiusKm: number = 50
): { distanceKm: number; score: number; tier: string } {
  const R = 6371; // Earth radius in km
  const dLat = ((itemLat - userLat) * Math.PI) / 180;
  const dLng = ((itemLng - userLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((userLat * Math.PI) / 180) *
      Math.cos((itemLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = R * c;

  const score = Math.max(0, 100 - (distanceKm / maxRadiusKm) * 100);
  let tier: string;
  if (distanceKm <= 0.5) tier = "hyperlocal";
  else if (distanceKm <= 5) tier = "local";
  else if (distanceKm <= 50) tier = "state";
  else tier = "national";

  return { distanceKm, score, tier };
}