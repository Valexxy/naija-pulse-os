// Service Worker for Web Push Notifications & Off-Site Reminders
// Pure JS (no TypeScript annotations or process.env) so browsers register cleanly.

const CACHE_NAME = "naija-pulse-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(["/", "/icon.svg"]).catch(() => {}))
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
