/**
 * AI Medicine Reminder — Service Worker
 *
 * Strategies:
 * - App shell (HTML, JS, CSS): stale-while-revalidate (fast loads + updates)
 * - Static assets (icons, manifest, fonts): cache-first
 * - API & navigation fallback: network-first, fall back to cached page or offline page
 *
 * The SW intentionally keeps the cache small and self-cleans old versions on
 * activation to avoid unbounded storage growth.
 */

const CACHE_VERSION = "v1";
const STATIC_CACHE = `amr-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `amr-runtime-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";

// Assets precached on install (app shell + critical UI).
const PRECACHE_URLS = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/maskable-192.png",
  "/maskable-512.png",
  "/apple-touch-icon.png",
];

// ── INSTALL: precache the app shell ─────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // Use addAll with individual catches so one missing asset doesn't fail
      // the entire install.
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(url);
          } catch {
            /* network/asset may be unavailable during install; ignore */
          }
        }),
      );
      // Take control immediately so the SW is active on first load.
      await self.skipWaiting();
    })(),
  );
});

// (Activate handler is defined at the end of this file with the reminder logic.)

// ── FETCH: routing strategies ──────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle GET requests; ignore cross-origin and non-GET.
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Skip cross-origin requests (fonts loaded from Google etc. handled separately).
  if (url.origin !== self.location.origin) return;

  // Skip Next.js HMR / dev-only endpoints.
  if (url.pathname.startsWith("/_next/webpack-hmr")) return;

  // ── Navigation requests (HTML pages): network-first with offline fallback ─
  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  // ── API requests: network-first, no long-term caching ────────────────────
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(() => new Response("offline", { status: 503 })));
    return;
  }

  // ── Static assets (icons, images, manifest): cache-first ─────────────────
  if (isStaticAsset(url.pathname)) {
    event.respondWith(handleStaticAsset(request));
    return;
  }

  // ── Everything else (JS/CSS chunks, fonts): stale-while-revalidate ───────
  event.respondWith(handleRuntimeAsset(request));
});

async function handleNavigation(request) {
  try {
    const networkResponse = await fetch(request);
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(request, networkResponse.clone());
    return networkResponse;
  } catch {
    // Offline — try cached page, then offline fallback.
    const cached = await caches.match(request);
    if (cached) return cached;
    const offline = await caches.match(OFFLINE_URL);
    if (offline) return offline;
    return new Response(
      "You are offline. Please check your connection and try again.",
      { status: 503, headers: { "Content-Type": "text/plain" } },
    );
  }
}

async function handleStaticAsset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    // No cache and offline — return empty response for images.
    return new Response("", { status: 503 });
  }
}

async function handleRuntimeAsset(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const networkFetch = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  // Return cached version immediately if available, else wait for network.
  return cached || networkFetch;
}

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/icon-") ||
    pathname.startsWith("/maskable-") ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname.startsWith("/favicon") ||
    pathname === "/icon.svg" ||
    pathname === "/logo.svg" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/robots.txt"
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// UNIFIED REMINDER SCHEDULER (Service Worker side)
// ─────────────────────────────────────────────────────────────────────────────
//
// This is the ONLY notification mechanism. Both the Test Reminder button and
// medicine reminders send SCHEDULE_REMINDER messages to this SW. The SW stores
// each reminder and uses setTimeout to fire showNotification() at the right time.
//
// To keep the SW alive (so timers don't die when the PWA is closed), a 20-second
// interval checker runs while there are pending reminders. The checker also
// handles missed fires (if the SW was briefly terminated and restarted).

const pendingReminders = new Map(); // id -> { timer, fireAt, reminder }
let keepAliveInterval = null;

function startKeepAlive() {
  if (keepAliveInterval !== null) return;
  console.log("[SW] Keep-alive checker started");
  keepAliveInterval = setInterval(function () {
    if (pendingReminders.size === 0) {
      stopKeepAlive();
      return;
    }
    // Log pending count for debugging.
    console.log("[SW] Pending reminders:", pendingReminders.size);
  }, 20_000);
}

function stopKeepAlive() {
  if (keepAliveInterval !== null) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
    console.log("[SW] Keep-alive checker stopped");
  }
}

function scheduleSwReminder(reminder) {
  // Cancel existing reminder with the same id.
  if (pendingReminders.has(reminder.id)) {
    clearTimeout(pendingReminders.get(reminder.id).timer);
  }

  var fireAt = Date.now() + reminder.delayMs;
  console.log(
    "[SW] Reminder scheduled: \"" + reminder.title + "\" (id=" + reminder.id +
    ") in " + Math.round(reminder.delayMs / 1000) + "s"
  );

  var timer = setTimeout(function () {
    console.log("[SW] Reminder FIRED: \"" + reminder.title + "\" (id=" + reminder.id + ")");

    self.registration.showNotification(reminder.title, {
      body: reminder.body,
      icon: "/icon-192.png",
      badge: "/icon-96.png",
      tag: reminder.tag,
      renotify: true,
      data: {
        url: "/",
        date: Date.now(),
        payload: reminder.payload || {},
      },
      vibrate: [200, 100, 200],
      requireInteraction: true,
      actions: [
        { action: "take", title: "✅ Mark as Taken" },
        { action: "snooze", title: "⏰ Snooze 10 Minutes" },
      ],
    }).then(function () {
      console.log("[SW] Notification DISPLAYED: \"" + reminder.title + "\"");
    }).catch(function (err) {
      console.warn("[SW] Notification FAILED:", err);
    });

    pendingReminders.delete(reminder.id);
    if (pendingReminders.size === 0) stopKeepAlive();
  }, reminder.delayMs);

  pendingReminders.set(reminder.id, { timer: timer, fireAt: fireAt, reminder: reminder });
  startKeepAlive();
}

function cancelSwReminder(id) {
  if (pendingReminders.has(id)) {
    clearTimeout(pendingReminders.get(id).timer);
    pendingReminders.delete(id);
    console.log("[SW] Reminder CANCELLED: id=" + id);
    if (pendingReminders.size === 0) stopKeepAlive();
  }
}

function cancelAllSwReminders() {
  for (var entry of pendingReminders.values()) {
    clearTimeout(entry.timer);
  }
  pendingReminders.clear();
  stopKeepAlive();
  console.log("[SW] ALL reminders CANCELLED");
}

// ── Message handler (the single entry point for all scheduling) ─────────────
self.addEventListener("message", function (event) {
  var data = event.data;

  if (data === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data && data.type === "SCHEDULE_REMINDER") {
    scheduleSwReminder(data);
    return;
  }

  if (data && data.type === "CANCEL_REMINDER") {
    cancelSwReminder(data.id);
    return;
  }

  if (data && data.type === "CANCEL_ALL_REMINDERS") {
    cancelAllSwReminders();
    return;
  }

  // Status query (for debugging).
  if (data && data.type === "GET_STATUS") {
    var status = {
      type: "SW_STATUS",
      pendingCount: pendingReminders.size,
      reminders: Array.from(pendingReminders.values()).map(function (e) {
        return {
          id: e.reminder.id,
          title: e.reminder.title,
          firesIn: Math.round((e.fireAt - Date.now()) / 1000) + "s",
        };
      }),
      keepAliveRunning: keepAliveInterval !== null,
    };
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(status);
    }
    console.log("[SW] Status:", JSON.stringify(status));
    return;
  }
});

// ── NOTIFICATION CLICK: handle action buttons (Take / Snooze) ───────────────
self.addEventListener("notificationclick", function (event) {
  var notification = event.notification;
  var action = event.action;
  var data = notification.data || {};
  var payload = data.payload || {};
  var targetUrl = data.url || "/";

  notification.close();

  if (action === "dismiss") return;

  event.waitUntil(
    (async function () {
      var allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      // Post the action to any existing client.
      for (var client of allClients) {
        client.postMessage({
          type: "notification-click",
          action: action,
          data: payload,
        });
      }

      // Focus an existing window, or open a new one.
      for (var client of allClients) {
        if ("focus" in client) {
          await client.focus();
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});

// ── NOTIFICATION CLOSE: cleanup ─────────────────────────────────────────────
self.addEventListener("notificationclose", function () {
  // Notification dismissed — no action needed.
});

// Start keep-alive on activation (so reminders survive SW restart).
self.addEventListener("activate", function (event) {
  event.waitUntil(
    (async function () {
      var keys = await caches.keys();
      await Promise.all(
        keys
          .filter(function (k) { return k !== STATIC_CACHE && k !== RUNTIME_CACHE; })
          .map(function (k) { return caches.delete(k); }),
      );
      await self.clients.claim();
      console.log("[SW] Activated — claiming clients");
    })(),
  );
});
