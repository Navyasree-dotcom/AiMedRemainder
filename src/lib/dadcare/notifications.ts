"use client";

import { playNotificationSound, playUrgentSound } from "./sound";
import { getSWRegistration, hasNotificationPermission } from "./pwa";
import { isNativeApp } from "./platform";

/**
 * Notification helpers with Service Worker support and sound.
 *
 * When running as a Capacitor native app, these functions are NOT used.
 * Instead, native-notifications.ts handles everything via @capacitor/local-notifications.
 *
 * This file is kept for the web/PWA fallback path.
 */

export function notificationsSupported(): boolean {
  // On native, we use Capacitor's plugin instead
  if (isNativeApp()) return false;
  return typeof window !== "undefined" && "Notification" in window;
}

export function getPermission(): NotificationPermission | "unsupported" {
  if (isNativeApp()) return "unsupported";
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestPermission(): Promise<NotificationPermission | "unsupported"> {
  if (isNativeApp()) return "unsupported";
  if (!notificationsSupported()) return "unsupported";
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return Notification.permission;
  }
}

/**
 * Send a medicine reminder notification via Service Worker with actions.
 * WEB ONLY - not used in native Capacitor builds.
 */
export async function sendMedicineReminder(
  medicineName: string,
  medicineId: string,
  scheduledTime: string,
  date: string,
  type: "normal" | "second" | "urgent" = "normal"
): Promise<void> {
  // Skip if running in native (Capacitor handles this)
  if (isNativeApp()) return;
  if (!notificationsSupported() || !hasNotificationPermission()) return;

  const sw = getSWRegistration();

  let title: string;
  let body: string;
  let tag: string;

  if (type === "urgent") {
    title = "DadCare - Missed Medicine!";
    body = "You may have missed your medicine. Please take it as soon as possible.";
    tag = `reminder-${medicineId}-${scheduledTime}-urgent`;
  } else if (type === "second") {
    title = "DadCare Reminder \u2764\uFE0F";
    body = `Reminder: Have you taken ${medicineName} yet?`;
    tag = `reminder-${medicineId}-${scheduledTime}-second`;
  } else {
    title = "DadCare Reminder \u2764\uFE0F";
    body = "It's time to take your medicine." + (medicineName ? ` ${medicineName}.` : "");
    tag = `reminder-${medicineId}-${scheduledTime}`;
  }

  const notificationData = {
    medicineId,
    medicineName,
    scheduledTime,
    date,
    reminderType: type,
    actions: [
      { action: "mark-taken", title: "Mark as Taken" },
      { action: "snooze", title: "Snooze 10 Min" },
    ],
  };

  // Try Service Worker first (works in background)
  if (sw) {
    try {
      await sw.showNotification(title, {
        body,
        icon: "/icons/icon-192x192.png",
        badge: "/icons/icon-192x192.png",
        tag,
        data: notificationData,
        requireInteraction: type !== "second",
        vibrate: type === "urgent" ? [300, 100, 300, 100, 300] : [200, 100, 200, 100, 200],
        renotify: true,
        actions: notificationData.actions,
      });
    } catch {
      // Fallback to basic Notification API
      sendFallbackNotification(title, body, tag);
    }
  } else {
    sendFallbackNotification(title, body, tag);
  }

  // Play sound
  if (type === "urgent") {
    playUrgentSound();
  } else {
    playNotificationSound();
  }
}

/**
 * Fallback to basic Notification API when SW is not available.
 */
function sendFallbackNotification(title: string, body: string, tag: string): void {
  try {
    const n = new Notification(title, {
      body,
      icon: "/icons/icon-192x192.png",
      badge: "/icons/icon-192x192.png",
      tag,
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200],
      renotify: true,
    });
    // Don't auto-close - persistent until acted upon
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some browsers throw; ignore
  }
}

/**
 * Legacy helper - kept for compatibility.
 */
export function sendNotification(title: string, body: string): void {
  if (isNativeApp()) return;
  if (!notificationsSupported()) return;
  if (Notification.permission !== "granted") return;
  sendFallbackNotification(title, body, "dadcare-reminder");
}

/**
 * Convenience wrapper for simple reminders (backward compat).
 */
export function sendSimpleMedicineReminder(medicineName?: string): void {
  if (isNativeApp()) return;
  const title = "DadCare Reminder \u2764\uFE0F";
  const body = medicineName
    ? `It's time to take your medicine: ${medicineName}.`
    : "It's time to take your medicine.";
  sendNotification(title, body);
  playNotificationSound();
}