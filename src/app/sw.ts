/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import {
  BackgroundSyncPlugin,
  ExpirationPlugin,
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const offlineMutationSync = new BackgroundSyncPlugin("np-offline-mutations", {
  maxRetentionTime: 24 * 60,
});

const customRuntimeCaching: RuntimeCaching[] = [
  // Queue offline Ground Truth & LGA Tracker POSTs for automatic background replay
  {
    matcher: ({ url, request }) =>
      request.method === "POST" && url.pathname.startsWith("/api/ground-truth/"),
    handler: new NetworkOnly({
      plugins: [offlineMutationSync],
    }),
  },
  // Cache Next.js App Router RSC prefetch payloads for instant & offline navigations
  {
    matcher: ({ request, url }) =>
      request.headers.get("Next-Router-Prefetch") === "1" && !url.pathname.startsWith("/api/"),
    handler: new StaleWhileRevalidate({
      cacheName: "np-rsc-prefetch",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 50,
          maxAgeSeconds: 24 * 60 * 60,
        }),
      ],
    }),
  },
  // Stale-while-revalidate for live intelligence feeds so offline mode still shows latest data
  {
    matcher: ({ url, request }) =>
      request.method === "GET" &&
      (url.pathname === "/api/news" ||
        url.pathname === "/api/weather" ||
        url.pathname === "/api/prices" ||
        url.pathname === "/api/state-ask"),
    handler: new StaleWhileRevalidate({
      cacheName: "np-live-intel-api",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 60,
          maxAgeSeconds: 12 * 60 * 60,
        }),
      ],
    }),
  },
  ...defaultCache,
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: customRuntimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

// Periodic Background Sync for installed Chromium PWAs to keep daily news fresh offline
self.addEventListener("periodicsync", (event) => {
  const syncEvent = event as ExtendableEvent & { tag?: string };
  if (syncEvent.tag === "np-daily-briefing") {
    syncEvent.waitUntil(
      fetch("/api/news?limit=12")
        .then(async (res) => {
          if (res.ok) {
            const cache = await caches.open("np-live-intel-api");
            await cache.put("/api/news?limit=12", res);
          }
        })
        .catch(() => undefined)
    );
  }
});

serwist.addEventListeners();
