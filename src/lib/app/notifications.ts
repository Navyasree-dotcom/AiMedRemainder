"use client";

/**
 * Browser Notification helpers. All client-side, no backend required.
 */

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getPermission(): NotificationPermission | "unsupported" {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return Notification.permission;
  }
}

export function sendNotification(title: string, body: string): void {
  if (!notificationsSupported()) return;
  if (Notification.permission !== "granted") return;
  try {
    const n = new Notification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: "medicine-reminder",
    });
    // Auto-close after 8 seconds.
    setTimeout(() => n.close(), 8000);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* Some browsers (mobile Safari) throw; ignore. */
  }
}

export function sendMedicineReminder(medicineName?: string): void {
  const title = "Medicine Reminder";
  const body = medicineName
    ? `Your scheduled medication is due: ${medicineName}. Time for your next dose.`
    : "Your scheduled medication is due. Time for your next dose.";
  sendNotification(title, body);
}
