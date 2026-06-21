/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope;

/* ============================================================
   DadCare PWA – Service Worker (sw.js)
   ============================================================ */

// ── Constants ────────────────────────────────────────────────
const CACHE_NAME = 'dadcare-v2';
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/icons/icon-192x192.png'
];

const REMINDER_INTERVAL_MS = 10_000; // 10 seconds
const SNOOZE_MS = 10 * 60 * 1000;   // 10 minutes

// ── IndexedDB helpers ───────────────────────────────────────
const DB_NAME = 'DadCareDB';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('schedule')) {
        db.createObjectStore('schedule', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('reminders')) {
        db.createObjectStore('reminders', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Save an array of schedule entries (upsert) */
async function saveSchedules(items: any[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction('schedule', 'readwrite');
  const store = tx.objectStore('schedule');
  for (const item of items) {
    store.put(item);
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Get all schedule records */
async function getAllSchedules(): Promise<any[]> {
  const db = await openDB();
  const tx = db.transaction('schedule', 'readonly');
  const store = tx.objectStore('schedule');
  const req = store.getAll();
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Check whether a reminder has already been fired for a given id & level */
async function getFiredReminder(id: string, level: string): Promise<boolean> {
  const db = await openDB();
  const tx = db.transaction('reminders', 'readonly');
  const store = tx.objectStore('reminders');
  const req = store.get(`${id}_${level}`);
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(!!req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Mark a reminder as fired */
async function setFiredReminder(id: string, level: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction('reminders', 'readwrite');
  const store = tx.objectStore('reminders');
  store.put({ id: `${id}_${level}`, firedAt: Date.now() });
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Get every fired reminder record (used for cleanup or debugging) */
async function getAllFiredReminders(): Promise<any[]> {
  const db = await openDB();
  const tx = db.transaction('reminders', 'readonly');
  const store = tx.objectStore('reminders');
  const req = store.getAll();
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ── Reminder check loop ─────────────────────────────────────
/**
 * Runs every 10 seconds. Compares current time against every schedule
 * entry and fires notifications at three escalation levels:
 *   - normal  : within 0-15 min of the target time
 *   - second  : within 15-30 min after the target time
 *   - urgent  : beyond 30 min after the target time
 */
async function checkReminders(): Promise<void> {
  try {
    const schedules = await getAllSchedules();
    if (!schedules.length) return;

    const now = Date.now();

    for (const sched of schedules) {
      const targetTime = new Date(sched.time).getTime();
      if (isNaN(targetTime)) continue;

      const diff = now - targetTime; // positive → past target

      let level: string | null = null;
      let body = '';

      if (diff >= 0 && diff < 15 * 60 * 1000) {
        level = 'normal';
        body = `Time to take ${sched.name || 'your medicine'}!`;
      } else if (diff >= 15 * 60 * 1000 && diff < 30 * 60 * 1000) {
        level = 'second';
        body = `Reminder: ${sched.name || 'your medicine'} was due ${(diff / 60_000).toFixed(0)} min ago!`;
      } else if (diff >= 30 * 60 * 1000) {
        level = 'urgent';
        body = `⚠️ URGENT: ${sched.name || 'your medicine'} is overdue by ${(diff / 60_000).toFixed(0)} min!`;
      }

      if (!level) continue;

      const alreadyFired = await getFiredReminder(sched.id, level);
      if (alreadyFired) continue;

      await self.registration.showNotification(`${sched.name || 'Medicine'} Reminder`, {
        body,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        tag: `${sched.id}_${level}`,
        requireInteraction: true,
        actions: [
          { action: 'mark-taken', title: 'Mark as Taken' },
          { action: 'snooze', title: 'Snooze 10 min' }
        ]
      });

      await setFiredReminder(sched.id, level);
    }
  } catch (err) {
    console.error('[DadCare SW] checkReminders error:', err);
  }
}

/** Start the periodic reminder-check loop */
function startReminderLoop(): void {
  checkReminders();
  setInterval(checkReminders, REMINDER_INTERVAL_MS);
}

// ── Install ──────────────────────────────────────────────────
self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[DadCare SW] Caching static assets');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// ── Activate ─────────────────────────────────────────────────
self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => {
      console.log('[DadCare SW] Activated – old caches purged');
      return self.clients.claim();
    })
  );
  startReminderLoop();
});

// ── Fetch (cache-first with network fallback) ──────────────
self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // Navigation requests fall back to cached /
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('/').then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Cache-first strategy with network fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        // Only cache successful same-origin responses
        if (response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    }).catch(() => {
      // If both cache and network fail, return a simple offline response
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});

// ── Notification click ───────────────────────────────────────
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  const action = event.action;

  // "Mark as Taken" → broadcast to all clients
  if (action === 'mark-taken') {
    self.clients.matchAll().then((clients) => {
      clients.forEach((client) => {
        client.postMessage({ type: 'MARK_TAKEN', tag: event.notification.tag });
      });
    });
    // Also focus/open the app
    focusOrOpenApp();
    return;
  }

  // "Snooze 10 min" → schedule a new notification in 10 minutes
  if (action === 'snooze') {
    const tag = event.notification.tag || 'snooze';
    setTimeout(() => {
      self.registration.showNotification('Snooze Reminder', {
        body: 'Your medicine is still pending – don\'t forget!',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        tag: `${tag}_snoozed`,
        requireInteraction: true,
        actions: [
          { action: 'mark-taken', title: 'Mark as Taken' },
          { action: 'snooze', title: 'Snooze 10 min' }
        ]
      });
    }, SNOOZE_MS);
    focusOrOpenApp();
    return;
  }

  // Default click → focus or open the app
  focusOrOpenApp();
});

/** Focus the first visible client or open a new window */
function focusOrOpenApp(): void {
  self.clients.matchAll({ type: 'window' }).then((clients) => {
    for (const client of clients) {
      if ('focus' in client) {
        (client as any).focus();
        return;
      }
    }
    // No visible window – open a new one
    self.clients.openWindow('/');
  });
}

// ── Message handler ─────────────────────────────────────────
self.addEventListener('message', async (event: ExtendableMessageEvent) => {
  const { type, data } = event.data || {};

  switch (type) {
    // Save new schedule entries received from the app
    case 'SCHEDULE_REMINDERS': {
      try {
        await saveSchedules(data);
        console.log('[DadCare SW] Schedules saved:', data);
      } catch (err) {
        console.error('[DadCare SW] Failed to save schedules:', err);
      }
      break;
    }

    // A medicine was marked as taken – clean up reminder records
    case 'UPDATE_TAKEN': {
      try {
        const db = await openDB();
        const tx = db.transaction('reminders', 'readwrite');
        const store = tx.objectStore('reminders');
        // Delete all fired-reminder entries that match the given schedule ids
        const ids: string[] = Array.isArray(data) ? data : [data];
        for (const id of ids) {
          const allKeys = await new Promise<string[]>((resolve, reject) => {
            const req = store.getAllKeys();
            req.onsuccess = () => resolve(req.result as string[]);
            req.onerror = () => reject(req.error);
          });
          for (const key of allKeys) {
            if (String(key).startsWith(`${id}_`)) {
              store.delete(key);
            }
          }
        }
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        console.log('[DadCare SW] UPDATE_TAKEN processed for:', ids);
      } catch (err) {
        console.error('[DadCare SW] UPDATE_TAKEN error:', err);
      }
      break;
    }

    // Force an immediate re-check (e.g. after schedule update)
    case 'RECHECK': {
      checkReminders();
      break;
    }

    default:
      break;
  }
});

// ── Start reminder loop immediately on load ──────────────────
startReminderLoop();
