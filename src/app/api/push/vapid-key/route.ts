import { NextResponse } from "next/server";
import { generateVAPIDKeys, setVapidDetails, sendNotification } from "web-push";

// Generate VAPID keys if not in env
let vapidKeys: { publicKey: string; privateKey: string };

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  vapidKeys = {
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
  };
} else {
  // Generate keys for development (in production, use persistent keys from env)
  vapidKeys = generateVAPIDKeys();
  console.log("Generated VAPID keys for development:", vapidKeys);
}

setVapidDetails("mailto:admin@naijapulse.os", vapidKeys.publicKey, vapidKeys.privateKey);

export async function GET() {
  return NextResponse.json({ publicKey: vapidKeys.publicKey });
}