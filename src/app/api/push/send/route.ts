import { NextRequest, NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { getSubscriptions, getVapidKeys } from "../subscribe/route";

// Re-setup VAPID
setVapidDetails("mailto:admin@naijapulse.os", getVapidKeys().publicKey, getVapidKeys().privateKey);

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, body: message, newsLat, newsLng, url, tag, icon, badge } = body;

    if (!title || !message || newsLat === undefined || newsLng === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const subscriptions = getSubscriptions();
    let sentCount = 0;
    let failedCount = 0;

    for (const [endpoint, data] of subscriptions.entries()) {
      const distance = haversineDistance(data.lat, data.lng, newsLat, newsLng);
      
      // Only send if news is within user's radius
      if (distance <= data.radiusKm) {
        try {
          const payload = JSON.stringify({
            title,
            body: message,
            icon: icon || "/icons/icon-192.png",
            badge: badge || "/icons/badge-72.png",
            tag: tag || `news-${Date.now()}`,
            data: { url: url || "/", distance: Math.round(distance * 10) / 10, lat: newsLat, lng: newsLng },
            actions: [
              { action: "open", title: "Read Story" },
              { action: "dismiss", title: "Dismiss" },
            ],
            requireInteraction: true,
            vibrate: [200, 100, 200],
            timestamp: Date.now(),
          });

          await sendNotification(data.subscription, payload);
          sentCount++;
          console.log(`Push sent to ${endpoint} (${distance.toFixed(1)}km away)`);
        } catch (error: any) {
          failedCount++;
          // Remove invalid subscriptions (410 Gone)
          if (error.statusCode === 410) {
            subscriptions.delete(endpoint);
            console.log(`Removed expired subscription: ${endpoint}`);
          } else {
            console.error(`Push failed for ${endpoint}:`, error);
          }
        }
      }
    }

    return NextResponse.json({ sent: sentCount, failed: failedCount, totalSubscriptions: subscriptions.size });
  } catch (error) {
    console.error("Push send error:", error);
    return NextResponse.json({ error: "Failed to send push" }, { status: 500 });
  }
}