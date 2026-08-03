import "server-only";
import webpush from "web-push";
import { db } from "@/lib/db";

/**
 * Web Push configuration and helpers.
 *
 * VAPID keys are read from environment variables. The public key is also
 * exposed to the client via NEXT_PUBLIC_VAPID_PUBLIC_KEY (safe — it's public).
 * The private key NEVER leaves the server.
 */

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject =
    process.env.VAPID_SUBJECT || "mailto:admin@ai-medicine-reminder.app";

  if (!publicKey || !privateKey) {
    throw new Error(
      "VAPID keys are not configured. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY environment variables.",
    );
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationPayload {
  title: string;
  body: string;
  /** URL to open when the notification is clicked. */
  url?: string;
  /** Notification tag (for grouping/replace). */
  tag?: string;
  /** Action buttons. */
  actions?: { action: string; title: string }[];
  /** Medicine ID for action handling. */
  medicineId?: string;
  /** Scheduled time for display. */
  scheduledTime?: string;
}

/**
 * Send a push notification to a single subscription.
 * Returns true on success, false on failure.
 */
export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: NotificationPayload,
): Promise<boolean> {
  ensureConfigured();

  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      {
        TTL: 86400, // 24 hours
        urgency: "high",
        topic: payload.tag || "medicine-reminder",
      },
    );
    return true;
  } catch (error) {
    const err = error as { statusCode?: number; message?: string };

    // 404 = subscription expired/unsubscribed — remove it.
    if (err.statusCode === 404 || err.statusCode === 410) {
      await db.pushSubscription
        .delete({ where: { endpoint: subscription.endpoint } })
        .catch(() => {});
      return false;
    }

    // 429 = rate limited — let the caller retry later.
    if (err.statusCode === 429) {
      console.warn("[web-push] Rate limited by push service");
      return false;
    }

    console.error("[web-push] Send failed:", err.statusCode, err.message);
    return false;
  }
}

/**
 * Send a notification to ALL subscriptions (broadcast — used for test
 * notifications or global announcements).
 */
export async function broadcastNotification(
  payload: NotificationPayload,
): Promise<number> {
  const subscriptions = await db.pushSubscription.findMany();
  let successCount = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      const ok = await sendPushNotification(sub, payload);
      if (ok) successCount++;
    }),
  );

  return successCount;
}

/**
 * Compute the next fire time for a reminder based on its frequency.
 * Returns a Date in UTC.
 */
export function computeNextFireTime(
  time: string, // HH:MM
  frequency: string,
  dayOfWeek?: number | null,
  dayOfMonth?: number | null,
  specificDate?: string | null,
  from: Date = new Date(),
): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const now = new Date(from);

  // Base: today at the specified time (in local time, then convert).
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hours,
    minutes,
    0,
    0,
  );

  switch (frequency) {
    case "once": {
      if (specificDate) {
        const [y, m, d] = specificDate.split("-").map(Number);
        const fireDate = new Date(y, (m ?? 1) - 1, d ?? 1, hours, minutes, 0, 0);
        return fireDate > now ? fireDate : fireDate; // even if past, return it
      }
      return today > now ? today : new Date(today.getTime() + 86400000);
    }

    case "daily": {
      // If today's time hasn't passed yet, fire today. Else tomorrow.
      if (today > now) return today;
      return new Date(today.getTime() + 86400000);
    }

    case "weekly": {
      const targetDay = dayOfWeek ?? 0;
      let diff = (targetDay - now.getDay() + 7) % 7;
      // If same day but time already passed, go to next week.
      if (diff === 0 && today <= now) diff = 7;
      const fireDate = new Date(today);
      fireDate.setDate(fireDate.getDate() + diff);
      return fireDate;
    }

    case "monthly": {
      const targetDay = dayOfMonth ?? 1;
      let month = now.getMonth();
      let year = now.getFullYear();
      let fireDate = new Date(year, month, targetDay, hours, minutes, 0, 0);

      // If date already passed this month, go to next month.
      if (fireDate <= now) {
        month++;
        if (month > 11) {
          month = 0;
          year++;
        }
        fireDate = new Date(year, month, Math.min(targetDay, daysInMonth(year, month)), hours, minutes, 0, 0);
      }
      return fireDate;
    }

    default:
      return today > now ? today : new Date(today.getTime() + 86400000);
  }
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * After a reminder fires, compute the next fire time (for recurring reminders).
 * For "once" reminders, mark as inactive.
 */
export function advanceFireTime(reminder: {
  time: string;
  frequency: string;
  dayOfWeek?: number | null;
  dayOfMonth?: number | null;
  specificDate?: string | null;
}): Date | null {
  if (reminder.frequency === "once") {
    return null; // No next fire — caller should mark inactive.
  }
  // Compute next fire from now (after the current one just fired).
  return computeNextFireTime(
    reminder.time,
    reminder.frequency,
    reminder.dayOfWeek,
    reminder.dayOfMonth,
    reminder.specificDate,
    new Date(),
  );
}
