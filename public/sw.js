/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = "dadcare-v2";
const STATIC_ASSETS = ["/", "/manifest.json", "/icons/icon-192x192.png", "/icons/icon-512x512.png", "/notification-sound.wav", "/urgent-sound.wav"];

// ─── Reminder state stored in IndexedDB ───────────────────────────────────────
interface ReminderEntry {
  id: string;
  medicineId: string;
  medicineName: string;
  scheduledTime: string; // HH:MM
  date: string; // YYYY-MM-DD
  firedAt: number;
  type: "normal" | "second" | "urgent";
  snoozedUntil?: number;
}

const DB_NAME = "dadcare-pwa";
const DB_VERSION = 1;
const REMINDER_STORE = "reminders";
const SCHEDULE_STORE = "schedule";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(REMINDER_STORE)) {
        db.createObjectStore(REMINDER_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SCHEDULE_STORE)) {
        const store = db.createObjectStore(SCHEDULE_STORE, { keyPath: "id" });
        store.createIndex("fireTime", "fireTime");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllSchedules(): Promise<any[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SCHEDULE_STORE, "readonly");
    const store = tx.objectStore(SCHEDULE_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function clearSchedules(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SCHEDULE_STORE, "readwrite");
    const store = tx.objectStore(SCHEDULE_STORE);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function saveSchedules(schedules: any[]): Promise<void> {
  const db = await openDB();
  await clearSchedules();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SCHEDULE_STORE, "readwrite");
    const store = tx.objectStore(SCHEDULE_STORE);
    for (const s of schedules) {
      store.put(s);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getFiredReminder(fireKey: string): Promise<ReminderEntry | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REMINDER_STORE, "readonly");
    const store = tx.objectStore(REMINDER_STORE);
    const req = store.get(fireKey);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function setFiredReminder(entry: ReminderEntry): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REMINDER_STORE, "readwrite");
    const store = tx.objectStore(REMINDER_STORE);
    store.put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ─── Notification Helpers ─────────────────────────────────────────────────────

function nowHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function timeToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

async function showNotification(title: string, body: string, tag: string, data?: any, requireInteraction = true) {
  await self.registration.showNotification(title, {
    body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
    tag,
    data: data || {},
    requireInteraction,
    vibrate: [200, 100, 200, 100, 200],
    renotify: true,
    actions: data?.actions || [
      { action: "mark-taken", title: "Mark as Taken" },
      { action: "snooze", title: "Snooze 10 min" },
    ],
  });
}

// ─── Reminder Check Loop ─────────────────────────────────────────────────────

let reminderInterval: number | null = null;

async function checkReminders() {
  const schedules = await getAllSchedules();
  if (!schedules.length) return;

  const now = nowHM();
  const today = todayKey();
  const nowMin = timeToMinutes(now);

  for (const sched of schedules) {
    const schedMin = timeToMinutes(sched.time);
    const diffMin = nowMin - schedMin;

    // Fire if within 0-1 minute window (or we missed by 1 min)
    if (diffMin < 0 || diffMin > 1) continue;

    const normalKey = `${today}|${sched.medicineId}|${sched.time}|normal`;
    const existing = await getFiredReminder(normalKey);
    if (existing) continue;

    await setFiredReminder({
      id: normalKey,
      medicineId: sched.medicineId,
      medicineName: sched.medicineName,
      scheduledTime: sched.time,
      date: today,
      firedAt: Date.now(),
      type: "normal",
    });

    // Schedule second reminder at +15 min and urgent at +30 min
    const secondKey = `${today}|${sched.medicineId}|${sched.time}|second`;
    const urgentKey = `${today}|${sched.medicineId}|${sched.time}|urgent`;

    await setFiredReminder({
      id: secondKey,
      medicineId: sched.medicineId,
      medicineName: sched.medicineName,
      scheduledTime: sched.time,
      date: today,
      firedAt: Date.now(),
      type: "second",
      snoozedUntil: Date.now() + 15 * 60 * 1000,
    });

    await setFiredReminder({
      id: urgentKey,
      medicineId: sched.medicineId,
      medicineName: sched.medicineName,
      scheduledTime: sched.time,
      date: today,
      firedAt: Date.now(),
      type: "urgent",
      snoozedUntil: Date.now() + 30 * 60 * 1000,
    });

    await showNotification(
      "DadCare Reminder \u2764\uFE0F",
      `It's time to take your medicine: ${sched.medicineName}.`,
      `reminder-${sched.medicineId}-${sched.time}`,
      {
        medicineId: sched.medicineId,
        medicineName: sched.medicineName,
        scheduledTime: sched.time,
        date: today,
        reminderType: "normal",
      }
    );
  }

  // Check for second (15 min) and urgent (30 min) reminders
  const fired = await getAllFiredReminders();
  for (const entry of fired) {
    if (entry.type === "second" && entry.snoozedUntil && Date.now() >= entry.snoozedUntil) {
      entry.type = "second-done";
      await setFiredReminder(entry);

      await showNotification(
        "DadCare Reminder \u2764\uFE0F",
        `Reminder: Have you taken ${entry.medicineName} yet?`,
        `reminder-${entry.medicineId}-${entry.scheduledTime}-second`,
        {
          medicineId: entry.medicineId,
          medicineName: entry.medicineName,
          scheduledTime: entry.scheduledTime,
          date: entry.date,
          reminderType: "second",
        }
      );
    }

    if (entry.type === "urgent" && entry.snoozedUntil && Date.now() >= entry.snoozedUntil) {
      entry.type = "urgent-done";
      await setFiredReminder(entry);

      await showNotification(
        "DadCare - Missed Medicine!",
        "You may have missed your medicine. Please take it as soon as possible.",
        `reminder-${entry.medicineId}-${entry.scheduledTime}-urgent`,
        {
          medicineId: entry.medicineId,
          medicineName: entry.medicineName,
          scheduledTime: entry.scheduledTime,
          date: entry.date,
          reminderType: "urgent",
        },
        true
      );
    }
  }
}

async function getAllFiredReminders(): Promise<ReminderEntry[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REMINDER_STORE, "readonly");
    const store = tx.objectStore(REMINDER_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function startReminderLoop() {
  if (reminderInterval) return;
  // Check every 10 seconds for precise timing
  reminderInterval = self.setInterval(checkReminders, 10_000) as unknown as number;
  checkReminders(); // Check immediately
}

// ─── Install & Activate ──────────────────────────────────────────────────────

self.addEventListener("install", (event) => {
  console.log("[Service Worker] Install event - starting installation");
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[Service Worker] Opened cache:", CACHE_NAME);
      console.log("[Service Worker] Caching static assets:", STATIC_ASSETS);
      return cache.addAll(STATIC_ASSETS);
    }).then(() => {
      console.log("[Service Worker] Cache complete. Calling skipWaiting() to activate immediately");
      self.skipWaiting();
    }).catch((err) => {
      console.error("[Service Worker] Installation failed:", err);
      throw err;
    })
  );
});

self.addEventListener("activate", (event) => {
  console.log("[Service Worker] Activate event - starting activation");
  event.waitUntil(
    caches.keys().then((keys) => {
      console.log("[Service Worker] Found cache keys:", keys);
      const oldCaches = keys.filter((k) => k !== CACHE_NAME);
      console.log("[Service Worker] Old caches to delete:", oldCaches);
      return Promise.all(oldCaches.map((k) => {
        console.log("[Service Worker] Deleting cache:", k);
        return caches.delete(k);
      }));
    }).then(() => {
      console.log("[Service Worker] Cache cleanup complete");
      console.log("[Service Worker] Calling clients.claim() to control all pages");
      self.clients.claim();
      console.log("[Service Worker] Starting reminder loop");
      startReminderLoop();
    }).catch((err) => {
      console.error("[Service Worker] Activation failed:", err);
      throw err;
    })
  );
});

// ─── Fetch (Offline Support) ──────────────────────────────────────────────────

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Skip non-GET requests
  if (request.method !== "GET") return;

  // Skip chrome-extension and other non-http(s)
  if (!request.url.startsWith("http")) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          // Cache successful responses for offline use
          if (response.ok && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          // If offline, try to serve from cache
          if (cached) return cached;
          // For navigation requests, serve the cached index
          if (request.mode === "navigate") {
            return caches.match("/");
          }
          return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
        });

      return cached || fetchPromise;
    })
  );
});

// ─── Push / Notification Click ────────────────────────────────────────────────

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const action = event.action;

  if (action === "mark-taken") {
    // Notify all clients to mark medicine as taken
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        client.postMessage({
          type: "MARK_TAKEN",
          medicineId: data.medicineId,
          scheduledTime: data.scheduledTime,
          date: data.date,
        });
      });
    });
    // Focus or open the app
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clients) => {
        if (clients.length > 0) {
          return clients[0].focus();
        }
        return self.clients.openWindow("/");
      })
    );
  } else if (action === "snooze") {
    // Snooze for 10 minutes - schedule a new notification
    const snoozeTag = `snooze-${data.medicineId}-${data.scheduledTime}-${Date.now()}`;
    event.waitUntil(
      self.registration.showNotification("DadCare Reminder \u2764\uFE0F", {
        body: `Snoozed: ${data.medicineName}. Will remind again in 10 minutes.`,
        icon: "/icons/icon-192x192.png",
        badge: "/icons/icon-192x192.png",
        tag: snoozeTag,
        data: { ...data, reminderType: "snoozed" },
        requireInteraction: false,
        vibrate: [100, 50, 100],
      }).then(() => {
        // Actually schedule the re-notification via setTimeout
        setTimeout(async () => {
          // Check if medicine was taken in the meantime by asking clients
          const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
          if (clients.length === 0) {
            await self.registration.showNotification("DadCare Reminder \u2764\uFE0F", {
              body: `It's time to take your medicine: ${data.medicineName}. (Snoozed)`,
              icon: "/icons/icon-192x192.png",
              badge: "/icons/icon-192x192.png",
              tag: `reminder-${data.medicineId}-${data.scheduledTime}-snooze`,
              data: { ...data, reminderType: "snooze-fire" },
              requireInteraction: true,
              vibrate: [200, 100, 200, 100, 200],
              actions: [
                { action: "mark-taken", title: "Mark as Taken" },
                { action: "snooze", title: "Snooze 10 min" },
              ],
            });
          }
        }, 10 * 60 * 1000);
      })
    );
  } else {
    // Default click - open/focus the app
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clients) => {
        if (clients.length > 0) {
          return clients[0].focus();
        }
        return self.clients.openWindow("/");
      })
    );
  }
});

self.addEventListener("notificationclose", (event) => {
  const data = event.notification.data || {};
  if (data.reminderType === "urgent") {
    // Track that urgent notification was dismissed without action
    // Could be used for escalation in the future
  }
});

// ─── Message Handler (from main thread) ───────────────────────────────────────

/**
 * Handle push events from the server
 * This is called when a push notification is sent to this device
 */
self.addEventListener("push", (event) => {
  console.log("[Service Worker] Push event received:", event);
  
  if (!event.data) {
    console.warn("[Service Worker] Push event has no data");
    return;
  }

  let payload: any;
  try {
    payload = event.data.json();
    console.log("[Service Worker] Parsed push payload:", payload);
  } catch (err) {
    console.error("[Service Worker] Failed to parse push data as JSON:", err);
    payload = {
      title: "Notification",
      body: event.data.text ? event.data.text() : "You have a new notification",
    };
  }

  const {
    title = "Dad's Care",
    body = "You have a new notification",
    tag = "medication-reminder",
    data = {},
    actions = [],
    badge = "/icons/icon-192x192.png",
    icon = "/icons/icon-512x512.png",
    image,
  } = payload;

  console.log("[Service Worker] Showing notification with title:", title);
  
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon,
      badge,
      image,
      data: {
        dateOfArrival: Date.now(),
        primaryKey: tag,
        ...data,
      },
      actions,
      requireInteraction: false,
      silent: false,
    })
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data;

  if (msg.type === "SCHEDULE_REMINDERS") {
    // Receive medicine schedules from main thread
    event.waitUntil(saveSchedules(msg.schedules || []));
  }

  if (msg.type === "UPDATE_TAKEN") {
    // When a medicine is marked as taken, remove pending reminders for it
    event.waitUntil(
      (async () => {
        const today = todayKey();
        const all = await getAllFiredReminders();
        const db = await openDB();
        const tx = db.transaction(REMINDER_STORE, "readwrite");
        const store = tx.objectStore(REMINDER_STORE);
        for (const entry of all) {
          if (
            entry.medicineId === msg.medicineId &&
            entry.scheduledTime === msg.scheduledTime &&
            entry.date === today
          ) {
            store.delete(entry.id);
          }
        }
      })()
    );
  }

  if (msg.type === "RECHECK") {
    checkReminders();
  }

  if (msg.type === "GET_VERSION") {
    event.ports[0]?.postMessage({ version: CACHE_NAME });
  }
});

// Start reminder loop when SW starts
startReminderLoop();

export {};
