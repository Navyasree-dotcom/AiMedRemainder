"use client";

/**
 * PWA Service Worker registration and helper utilities.
 */

let swRegistration: ServiceWorkerRegistration | null = null;

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined") {
    console.log("[DadCare PWA] Skipping SW registration: window is undefined (SSR)");
    return null;
  }
  
  if (!("serviceWorker" in navigator)) {
    console.warn("[DadCare PWA] Service Worker not supported in this browser");
    return null;
  }

  try {
    console.log("[DadCare PWA] Registering Service Worker at /sw.js with scope /");
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    swRegistration = registration;

    console.log("[DadCare PWA] Service Worker registered successfully");
    console.log("[DadCare PWA] SW state:", registration.installing?.state || registration.active?.state || "unknown");

    // Immediately claim all clients
    if (registration.active) {
      console.log("[DadCare PWA] Service Worker is already active, claiming clients");
      try {
        await registration.active.postMessage({ type: "CLAIM_CLIENTS" });
      } catch (e) {
        console.log("[DadCare PWA] Could not message active SW (expected if first load)");
      }
    }

    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (newWorker) {
        console.log("[DadCare PWA] New service worker installing");
        newWorker.addEventListener("statechange", () => {
          console.log("[DadCare PWA] Service Worker state changed to:", newWorker.state);
          if (newWorker.state === "activated") {
            console.log("[DadCare PWA] New service worker activated, claiming clients");
          }
        });
      }
    });

    // Listen for messages from SW (mark-taken actions from notification)
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "MARK_TAKEN") {
        window.dispatchEvent(
          new CustomEvent("dadcare-mark-taken", {
            detail: {
              medicineId: event.data.medicineId,
              scheduledTime: event.data.scheduledTime,
              date: event.data.date,
            },
          })
        );
      }
    });

    // Set up periodic update checks
    setInterval(async () => {
      try {
        await registration.update();
      } catch (e) {
        console.warn("[DadCare PWA] SW update check failed:", e);
      }
    }, 6 * 60 * 60 * 1000); // Every 6 hours

    return registration;
  } catch (error) {
    console.error("[DadCare PWA] SW registration failed:", error);
    if (error instanceof Error) {
      console.error("[DadCare PWA] Error details:", error.message);
    }
    return null;
  }
}

export function getSWRegistration(): ServiceWorkerRegistration | null {
  return swRegistration;
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // @ts-expect-error iOS Safari
    window.navigator?.standalone === true
  );
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) return "denied";
  if (Notification.permission === "granted") return "granted";
  const result = await Notification.requestPermission();
  return result;
}

export function hasNotificationPermission(): boolean {
  return typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted";
}

/**
 * Send medicine schedules to the Service Worker for background processing.
 */
export async function syncSchedulesToSW(schedules: Array<{
  id: string;
  medicineId: string;
  medicineName: string;
  time: string;
  fireTime: number;
}>): Promise<void> {
  if (!swRegistration?.active) return;
  swRegistration.active.postMessage({
    type: "SCHEDULE_REMINDERS",
    schedules,
  });
}

/**
 * Notify the SW that a medicine was taken (to cancel pending reminders).
 */
export async function notifySWTaken(medicineId: string, scheduledTime: string): Promise<void> {
  if (!swRegistration?.active) return;
  swRegistration.active.postMessage({
    type: "UPDATE_TAKEN",
    medicineId,
    scheduledTime,
  });
}

// ─── Install Prompt ────────────────────────────────────────────────────────────

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;

export function initInstallPrompt(): void {
  if (typeof window === "undefined") return;

  console.log("[DadCare PWA] Initializing install prompt listeners");

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    console.log("[DadCare PWA] beforeinstallprompt event received - app is installable!");
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    window.dispatchEvent(new CustomEvent("dadcare-install-available"));
  });

  window.addEventListener("appinstalled", () => {
    console.log("[DadCare PWA] App installed successfully");
    deferredPrompt = null;
    window.dispatchEvent(new CustomEvent("dadcare-installed"));
  });

  window.addEventListener("beforeinstallprompt", () => {
    console.log("[DadCare PWA] This page is installable as a PWA");
  });

  // Log installability status
  if (window.matchMedia("(display-mode: standalone)").matches) {
    console.log("[DadCare PWA] App is running in standalone mode (already installed)");
  }
}

export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  return outcome === "accepted";
}

export function canInstall(): boolean {
  return deferredPrompt !== null;
}

export function isInstalled(): boolean {
  return isStandalone();
}
