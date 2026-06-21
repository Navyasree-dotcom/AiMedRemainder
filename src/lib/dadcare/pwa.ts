"use client";

/**
 * PWA Service Worker registration and helper utilities.
 */

let swRegistration: ServiceWorkerRegistration | null = null;

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined") return null;
  if (!("serviceWorker" in navigator)) {
    console.warn("[DadCare PWA] Service Worker not supported");
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    swRegistration = registration;

    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (newWorker) {
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "activated") {
            console.log("[DadCare PWA] New service worker activated");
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

    console.log("[DadCare PWA] Service Worker registered");
    return registration;
  } catch (error) {
    console.error("[DadCare PWA] SW registration failed:", error);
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

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    window.dispatchEvent(new CustomEvent("dadcare-install-available"));
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    window.dispatchEvent(new CustomEvent("dadcare-installed"));
  });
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