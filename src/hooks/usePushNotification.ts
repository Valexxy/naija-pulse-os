"use client";

import { useEffect, useState, useCallback } from "react";

interface PushNotificationOptions {
  userLat?: number;
  userLng?: number;
  radiusKm?: number;
  onNotificationClick?: (data: any) => void;
}

interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export function usePushNotification({
  userLat,
  userLng,
  radiusKm = 25,
  onNotificationClick,
}: PushNotificationOptions) {
  const [subscription, setSubscription] = useState<PushSubscriptionData | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if push notifications are supported
  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window;
    setIsSupported(supported);

    if (supported) {
      setPermission(Notification.permission);
    }
  }, []);

  // Register service worker
  const registerServiceWorker = useCallback(async () => {
    if (!isSupported) return null;

    try {
      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });
      console.log("Service Worker registered:", registration.scope);
      return registration;
    } catch (err) {
      console.error("Service Worker registration failed:", err);
      setError("Failed to register service worker");
      return null;
    }
  }, [isSupported]);

  // Subscribe to push notifications
  const subscribe = useCallback(async () => {
    if (!isSupported) {
      setError("Push notifications not supported");
      return null;
    }

    if (Notification.permission === "denied") {
      setError("Notification permission denied");
      return null;
    }

    try {
      // Request permission if not granted
      if (Notification.permission === "default") {
        const perm = await Notification.requestPermission();
        setPermission(perm);
        if (perm !== "granted") {
          setError("Notification permission not granted");
          return null;
        }
      }

      const registration = await registerServiceWorker();
      if (!registration) return null;

      // Get VAPID public key from server
      const vapidResponse = await fetch("/api/push/vapid-key");
      if (!vapidResponse.ok) {
        throw new Error("Failed to get VAPID key");
      }
      const { publicKey } = await vapidResponse.json();

      // Convert VAPID key to Uint8Array
      const applicationServerKey = urlBase64ToUint8Array(publicKey);

      // Subscribe to push
      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as BufferSource,
      });

      const subscriptionData: PushSubscriptionData = {
        endpoint: pushSubscription.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(pushSubscription.getKey("p256dh")!),
          auth: arrayBufferToBase64(pushSubscription.getKey("auth")!),
        },
      };

      // Send subscription to server with user location
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscriptionData,
          userLat,
          userLng,
          radiusKm,
        }),
      });

      setSubscription(subscriptionData);
      setError(null);
      return subscriptionData;
    } catch (err) {
      console.error("Push subscription failed:", err);
      setError(err instanceof Error ? err.message : "Subscription failed");
      return null;
    }
  }, [isSupported, userLat, userLng, radiusKm, registerServiceWorker]);

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async () => {
    if (!isSupported || !subscription) return;

    try {
      const registration = await navigator.serviceWorker.ready;
      const pushSubscription = await registration.pushManager.getSubscription();
      if (pushSubscription) {
        await pushSubscription.unsubscribe();
      }

      await fetch("/api/push/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });

      setSubscription(null);
    } catch (err) {
      console.error("Push unsubscription failed:", err);
    }
  }, [isSupported, subscription]);

  // Handle notification click
  useEffect(() => {
    if (!onNotificationClick) return;

    const handleClick = (event: MessageEvent) => {
      const data = event.data;
      onNotificationClick(data);
    };

    navigator.serviceWorker.addEventListener("message", handleClick);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleClick);
    };
  }, [onNotificationClick]);

  // Check existing subscription on mount
  useEffect(() => {
    if (!isSupported) return;

    const checkSubscription = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const pushSubscription = await registration.pushManager.getSubscription();
        if (pushSubscription) {
          setSubscription({
            endpoint: pushSubscription.endpoint,
            keys: {
              p256dh: arrayBufferToBase64(pushSubscription.getKey("p256dh")!),
              auth: arrayBufferToBase64(pushSubscription.getKey("auth")!),
            },
          });
        }
      } catch (err) {
        console.error("Failed to check existing subscription:", err);
      }
    };

    checkSubscription();
  }, [isSupported]);

  return {
    isSupported,
    permission,
    subscription,
    error,
    subscribe,
    unsubscribe,
    isSubscribed: !!subscription,
  };
}

// Utility functions
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}