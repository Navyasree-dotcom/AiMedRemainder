let swRegistration = null;
let deferredPrompt = null;

/**
 * Registers the service worker at '/sw.js'.
 * Stores the registration for later use and sets up message listeners.
 *
 * @returns {Promise<ServiceWorkerRegistration|null>}
 */
export async function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });

    swRegistration = registration;

    // Listen for service worker updates
    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (!newWorker) return;

      newWorker.addEventListener("statechange", () => {
        if (
          newWorker.state === "activated" &&
          navigator.serviceWorker.controller
        ) {
          // A new version is available - could show update prompt
          window.dispatchEvent(
            new CustomEvent("dadcare-sw-updated", {
              detail: { registration },
            })
          );
        }
      });
    });

    // Listen for messages from the service worker
    navigator.serviceWorker.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || !data.type) return;

      if (data.type === "MARK_TAKEN") {
        // Dispatch a custom event so the app can react
        window.dispatchEvent(
          new CustomEvent("dadcare-mark-taken", {
            detail: {
              medicineId: data.medicineId,
              scheduledTime: data.scheduledTime,
              date: data.date,
            },
          })
        );
      }

      if (data.type === "SNOOZE") {
        window.dispatchEvent(
          new CustomEvent("dadcare-snooze", {
            detail: {
              medicineId: data.medicineId,
              scheduledTime: data.scheduledTime,
              date: data.date,
            },
          })
        );
      }
    });

    return registration;
  } catch (error) {
    console.warn("Service worker registration failed:", error);
    return null;
  }
}

/**
 * Returns the stored ServiceWorker registration, if available.
 */
export function getSWRegistration() {
  return swRegistration;
}

/**
 * Checks if the app is running in standalone mode (installed PWA).
 */
export function isStandalone() {
  if (typeof window === "undefined") return false;

  // Check display-mode media query
  if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
    return true;
  }

  // iOS Safari fallback
  if (navigator.standalone === true) {
    return true;
  }

  return false;
}

/**
 * Requests notification permission from the user.
 * @returns {Promise<string>} The permission result
 */
export async function requestNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }

  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

/**
 * Checks if the user has granted notification permission.
 */
export function hasNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  return Notification.permission === "granted";
}

/**
 * Sends the medicine schedules to the service worker so it can set up
 * alarms/notifications even when the app is not in the foreground.
 *
 * @param {Array} schedules - Array of schedule objects to sync
 */
export function syncSchedulesToSW(schedules) {
  if (!swRegistration) return;

  try {
    swRegistration.active.postMessage({
      type: "SCHEDULE_REMINDERS",
      schedules,
    });
  } catch {
    // Service worker might not be active
  }
}

/**
 * Notifies the service worker that a dose has been marked as taken,
 * so it can cancel any pending notifications for that dose.
 *
 * @param {string} medicineId
 * @param {string} scheduledTime
 */
export function notifySWTaken(medicineId, scheduledTime) {
  if (!swRegistration) return;

  try {
    swRegistration.active.postMessage({
      type: "UPDATE_TAKEN",
      medicineId,
      scheduledTime,
    });
  } catch {
    // Service worker might not be active
  }
}

/**
 * Listens for the `beforeinstallprompt` event and stores the deferred prompt.
 * Dispatches a "dadcare-install-available" custom event when the prompt is captured.
 *
 * @returns {Function} Cleanup function to remove the event listener
 */
export function initInstallPrompt() {
  function handleBeforeInstallPrompt(e) {
    e.preventDefault();
    deferredPrompt = e;

    window.dispatchEvent(
      new CustomEvent("dadcare-install-available", {
        detail: { canInstall: true },
      })
    );
  }

  window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

  return function cleanup() {
    window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  };
}

/**
 * Prompts the user to install the PWA.
 * @returns {Promise<{outcome: string}>} - "accepted", "dismissed", or "unavailable"
 */
export async function promptInstall() {
  if (!deferredPrompt) {
    return { outcome: "unavailable" };
  }

  try {
    const result = await deferredPrompt.prompt();
    const choiceResult = result.outcome;

    // Clear the deferred prompt after use (can only be used once)
    deferredPrompt = null;

    if (choiceResult === "accepted") {
      return { outcome: "accepted" };
    } else {
      return { outcome: "dismissed" };
    }
  } catch {
    deferredPrompt = null;
    return { outcome: "unavailable" };
  }
}

/**
 * Returns true if a deferred install prompt is available.
 */
export function canInstall() {
  return deferredPrompt !== null;
}

/**
 * Returns true if the app appears to be installed (running in standalone mode).
 */
export function isInstalled() {
  return isStandalone();
}