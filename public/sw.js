// Service Worker for Offline-First PWA Caching & Web Push Notifications
// Pure JS so browsers register cleanly in both development and production.

const CACHE_NAME = "naija-pulse-offline-v3";
const PRECACHE_URLS = ["/", "/offline", "/icon.svg", "/manifest.webmanifest"];
const OFFLINE_API_PATHS = [
  "/api/emergency-numbers",
  "/api/opportunities",
  "/api/proverbs",
  "/api/daily-facts",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) return caches.delete(name);
          return Promise.resolve(false);
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for Next.js static assets
  if (url.pathname.startsWith("/_next/static/") || /\.(svg|png|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetched = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
    return;
  }

  // Network-first with offline cache fallback for pages & offline-critical APIs
  const isNav = req.mode === "navigate";
  const isOfflineApi = OFFLINE_API_PATHS.some((p) => url.pathname.startsWith(p));
  if (isNav || isOfflineApi) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (isNav) {
            const offlinePage = await caches.match("/offline");
            if (offlinePage) return offlinePage;
          }
          return new Response(JSON.stringify({ ok: false, offline: true }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        })
    );
  }
});

// Push event - show notification even when user is not on the website
self.addEventListener("push", (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    const title = data.title || "Naija Pulse OS";
    const options = {
      body: data.body || "",
      icon: data.icon || "/icon.svg",
      badge: data.badge || "/icon.svg",
      tag: data.tag || "naija-pulse-alert",
      requireInteraction: true,
      actions: data.actions || [
        { action: "open", title: "Open App" },
        { action: "dismiss", title: "Dismiss" },
      ],
      data: data.data || { url: data.url || "/" },
      vibrate: [200, 100, 200],
      timestamp: Date.now(),
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    console.error("Push error:", err);
  }
});

// Message listener for scheduled Day Planner & overdue ("not on time") reminders
self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "SHOW_LOCAL_NOTIFICATION" && msg.title) {
    event.waitUntil(
      self.registration.showNotification(msg.title, {
        body: msg.body || "",
        icon: "/icon.svg",
        badge: "/icon.svg",
        tag: msg.tag || "pa-reminder",
        requireInteraction: true,
        vibrate: [200, 100, 200],
      })
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate?.(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
