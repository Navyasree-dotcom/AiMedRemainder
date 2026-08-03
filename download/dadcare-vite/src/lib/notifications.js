import { playNotificationSound, playUrgentSound } from "./sound";
import { getSWRegistration, hasNotificationPermission } from "./pwa";

/**
 * Checks if the browser supports the Notification API.
 */
export function notificationsSupported() {
  if (typeof window === "undefined") return false;
  return "Notification" in window;
}

/**
 * Returns the current notification permission status.
 * Returns "unsupported" if the Notification API is not available.
 */
export function getPermission() {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

/**
 * Requests notification permission from the user.
 * @returns {Promise<string>} The permission result: "granted", "denied", or "default"
 */
export async function requestPermission() {
  if (!notificationsSupported()) return "unsupported";
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return "denied";
  }
}

/**
 * Sends a simple notification with the given title and body.
 *
 * @param {string} title
 * @param {string} body
 */
export function sendNotification(title, body) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;

  try {
    // Try Service Worker notification first (works even when page is in background)
    const registration = getSWRegistration();
    if (registration) {
      registration.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-72.png",
        vibrate: [200, 100, 200],
        tag: "dadcare-general",
      });
      return;
    }
  } catch {
    // Fall through to basic Notification
  }

  try {
    new Notification(title, {
      body,
      icon: "/icons/icon-192.png",
    });
  } catch {
    // Notification failed silently
  }
}

/**
 * Sends a medicine reminder notification.
 *
 * @param {string} medicineName   - Name of the medicine
 * @param {string} medicineId     - ID of the medicine
 * @param {string} scheduledTime  - HH:MM scheduled time
 * @param {string} date           - YYYY-MM-DD date key
 * @param {string} type           - "reminder" or "urgent"
 */
export function sendMedicineReminder(medicineName, medicineId, scheduledTime, date, type) {
  if (!notificationsSupported()) return;
  if (!hasNotificationPermission()) return;

  const isUrgent = type === "urgent";
  const title = isUrgent
    ? "DadCare - Missed Medicine!"
    : `DadCare - Time for ${medicineName}`;

  const body = isUrgent
    ? `You missed your ${medicineName} dose scheduled at ${scheduledTime}. Please take it as soon as possible.`
    : `It's time to take ${medicineName} (${scheduledTime}). Stay on track with your health!`;

  const tag = `dadcare-${medicineId}-${date}-${scheduledTime}`;

  try {
    // Try Service Worker notification for richer features (actions, background support)
    const registration = getSWRegistration();
    if (registration) {
      registration.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-72.png",
        vibrate: isUrgent ? [300, 100, 300, 100, 300] : [200, 100, 200],
        tag,
        requireInteraction: isUrgent,
        actions: [
          { action: "mark-taken", title: "Mark as Taken" },
          { action: "snooze", title: "Snooze 10 Min" },
        ],
        data: {
          type: "MEDICINE_REMINDER",
          medicineId,
          scheduledTime,
          date,
        },
      });

      // Play appropriate sound
      if (isUrgent) {
        playUrgentSound();
      } else {
        playNotificationSound();
      }
      return;
    }
  } catch {
    // Fall through to basic Notification
  }

  try {
    new Notification(title, {
      body,
      icon: "/icons/icon-192.png",
      tag,
      requireInteraction: isUrgent,
    });

    // Play appropriate sound
    if (isUrgent) {
      playUrgentSound();
    } else {
      playNotificationSound();
    }
  } catch {
    // Notification failed silently
  }
}