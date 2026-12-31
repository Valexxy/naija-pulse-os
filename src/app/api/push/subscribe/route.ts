import { NextRequest, NextResponse } from "next/server";
import { getVapidKeys } from "@/lib/vapid";

// In-memory subscription store (use Redis/DB in production)
const subscriptions = new Map<string, { subscription: any; lat: number; lng: number; radiusKm: number }>();

export async function POST(request: NextRequest) {
  getVapidKeys();
  try {
    const body = await request.json();
    const { subscription, userLat, userLng, radiusKm = 25 } = body;

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
    }

    // Store subscription with location
    subscriptions.set(subscription.endpoint, {
      subscription,
      lat: userLat || 6.2,
      lng: userLng || 6.8,
      radiusKm,
    });

    console.log(`Push subscription added: ${subscription.endpoint} for coords (${userLat}, ${userLng})`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Push subscribe error:", error);
    return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
  }
}

// Export for use in news trail tracker
export function getSubscriptions() {
  return subscriptions;
}

export { getVapidKeys };