"use client";

import type { Medicine } from "./types";

/**
 * ┌────────────────────────────────────────────────────────────────────────┐
 * │                   UNIFIED REMINDER SCHEDULER                           │
 * │                                                                        │
 * │  This is the SINGLE source of truth for ALL notification scheduling.   │
 * │  Both the Test Reminder button AND medicine reminders use this file.   │
 * │                                                                        │
 * │  Architecture:                                                         │
 * │  ┌─────────┐   ┌─────────────┐   ┌──────────────┐   ┌──────────────┐ │
 * │  │  Page   │──▶│ ReminderSch.│──▶│  SW Message  │──▶│ SW setTimeout│ │
 * │  │ (React) │   │  (this lib) │   │  postMessage │   │  + showNotif │ │
 * │  └─────────┘   └─────────────┘   └──────────────┘   └──────────────┘ │
 * │                                                                        │
 * │  The SW receives a SCHEDULE_REMINDER message with:                    │
 * │    { id, delayMs, title, body, tag, payload }                         │
 * │                                                                        │
 * │  The SW sets a setTimeout(delayMs) then calls:                         │
 * │    self.registration.showNotification(title, { body, ... })           │
 * │                                                                        │
 * │  This is the SAME mechanism for both Test Reminders and Medicine       │
 * │  Reminders — there is no separate path.                               │
 * │                                                                        │
 * │  SW limitations (platform-imposed):                                    │
 * │  - The SW can be terminated by the browser after ~30s of inactivity.  │
 * │  - For long delays (hours), the SW may not survive long enough.       │
 * │  - The 30s interval checker (in sw.js) mitigates this by keeping the   │
 * │    SW alive while there are pending reminders.                          │
 * └────────────────────────────────────────────────────────────────────┘
 */

/** A scheduled reminder — used for both test and medicine reminders. */
export interface ScheduledReminder {
  /** Unique ID (medicineId__time for medicines, "test" for test reminders). */
  id: string;
  /** Milliseconds until the reminder should fire. */
  delayMs: number;
  /** Notification title. */
  title: string;
  /** Notification body text. */
  body: string;
  /** Notification tag (for grouping/replacing). */
  tag: string;
  /** Extra data passed to the SW (medicineId, scheduledTime, etc.). */
  payload: Record<string, string>;
  /** Repeat at the same time every day on native devices. */
  repeatDaily?: boolean;
}

/** Check if running inside Capacitor (native Android/iOS). */
function isNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

/** Wait for the SW to be ready and return its registration. */
async function getSW(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

/** Check if notifications are supported. */
export function notificationsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator
  );
}

/** Get current permission status. */
export function getPermission(): NotificationPermission | "unsupported" {
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/** Request notification permission. Returns true if granted. */
export async function requestPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    console.log("[ReminderScheduler] Permission result:", result);
    return result === "granted";
  } catch (err) {
    console.warn("[ReminderScheduler] Permission request failed:", err);
    return false;
  }
}

/**
 * Compute the delay (in ms) until the next occurrence of a HH:MM time.
 * If the time has already passed today, schedules for tomorrow.
 */
function delayUntilNext(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(hours, minutes, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

/** Deterministic reminder ID from medicineId + time. */
function reminderId(medicineId: string, time: string): string {
  return `${medicineId}__${time}`;
}

/** Build the notification body for a medicine. */
function buildMedicineBody(med: Medicine): string {
  const parts = [`Time to take your medicine:\n${med.name}`];
  if (med.dosage) parts.push(`Dosage: ${med.dosage}`);
  if (med.notes) parts.push(`Instructions: ${med.notes}`);
  return parts.join("\n");
}

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC API — used by all features (Test, Add, Edit, Delete, Scanner, Restore)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schedule a single reminder (the core function).
 *
 * Sends a SCHEDULE_REMINDER message to the Service Worker. The SW stores it
 * and uses setTimeout to fire self.registration.showNotification() at the
 * right time.
 *
 * This is the ONLY scheduling function — used by both test and medicine reminders.
 */
export async function scheduleReminder(reminder: ScheduledReminder): Promise<void> {
  console.log(
    `[ReminderScheduler] Scheduling reminder "${reminder.title}" (id=${reminder.id}) ` +
    `in ${Math.round(reminder.delayMs / 1000)}s`,
  );

  // Native path (Capacitor).
  if (isNative()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") {
        console.warn("[ReminderScheduler] Native notification permission was not granted");
        return;
      }

      const numId = Math.abs(
        [...reminder.id].reduce((h, c) => (h << 5) - h + c.charCodeAt(0), 0),
      ) % 1000000;
      const at = new Date(Date.now() + reminder.delayMs);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: numId,
            title: reminder.title,
            body: reminder.body,
            schedule: reminder.repeatDaily
              ? { at, repeats: true, every: "day" }
              : { at, repeats: false },
            extra: reminder.payload,
          },
        ],
      });
      console.log(
        `[ReminderScheduler] Scheduled (native, ${reminder.repeatDaily ? "daily" : "one-shot"}): "${reminder.title}"`,
      );
    } catch (err) {
      console.warn(`[ReminderScheduler] Native schedule failed:`, err);
    }
    return;
  }

  // Web path — send to the Service Worker.
  const reg = await getSW();
  if (!reg || !reg.active) {
    console.warn("[ReminderScheduler] SW not ready — cannot schedule");
    return;
  }

  reg.active.postMessage({
    type: "SCHEDULE_REMINDER",
    id: reminder.id,
    delayMs: reminder.delayMs,
    title: reminder.title,
    body: reminder.body,
    tag: reminder.tag,
    payload: reminder.payload,
  });
  console.log(`[ReminderScheduler] Scheduled (SW): "${reminder.title}"`);
}

/**
 * Cancel a single reminder by ID.
 */
export async function cancelReminder(id: string): Promise<void> {
  console.log(`[ReminderScheduler] Cancelling reminder (id=${id})`);

  if (isNative()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const numId = Math.abs(
        [...id].reduce((h, c) => (h = (h << 5) - h + c.charCodeAt(0)) | 0, 0),
      ) % 1000000;
      await LocalNotifications.cancel({ notifications: [{ id: numId }] });
    } catch {
      /* ignore */
    }
    return;
  }

  const reg = await getSW();
  if (!reg || !reg.active) return;
  reg.active.postMessage({ type: "CANCEL_REMINDER", id });
  console.log(`[ReminderScheduler] Cancelled (SW): id=${id}`);
}

/**
 * Cancel all pending reminders.
 */
export async function cancelAllReminders(): Promise<void> {
  console.log("[ReminderScheduler] Cancelling all reminders");

  if (isNative()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
    } catch {
      /* ignore */
    }
    return;
  }

  const reg = await getSW();
  if (!reg || !reg.active) return;
  reg.active.postMessage({ type: "CANCEL_ALL_REMINDERS" });
  console.log("[ReminderScheduler] All reminders cancelled (SW)");
}

// ─────────────────────────────────────────────────────────────────────────────
// MEDICINE-SPECIFIC HELPERS (build on top of the core scheduleReminder)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schedule all reminders for a medicine (one per time slot).
 * Used by: Add Medicine, Edit Medicine, Prescription Scanner.
 */
export async function scheduleMedicineReminders(medicine: Medicine): Promise<void> {
  console.log(
    `[ReminderScheduler] Scheduling ${medicine.times.length} reminder(s) for "${medicine.name}"`,
  );
  for (const time of medicine.times) {
    const id = reminderId(medicine.id, time);
    await scheduleReminder({
      id,
      delayMs: delayUntilNext(time),
      title: "💊 Medicine Reminder",
      body: buildMedicineBody(medicine),
      tag: `reminder-${id}`,
      payload: {
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        instructions: medicine.notes,
        scheduledTime: time,
      },
      repeatDaily: true,
    });
  }
  console.log(`[ReminderScheduler] Medicine reminders scheduled: "${medicine.name}"`);
}

/**
 * Cancel all reminders for a medicine.
 * Used by: Edit Medicine (before reschedule), Delete Medicine.
 */
export async function cancelMedicineReminders(medicine: Medicine): Promise<void> {
  console.log(`[ReminderScheduler] Cancelling reminders for "${medicine.name}"`);
  for (const time of medicine.times) {
    await cancelReminder(reminderId(medicine.id, time));
  }
}

/**
 * Restore all medicine reminders (used on app startup).
 * Cancels all existing, then reschedules all.
 */
export async function restoreReminders(medicines: Medicine[]): Promise<void> {
  console.log(`[ReminderScheduler] Restoring ${medicines.length} medicine reminder(s)`);
  await cancelAllReminders();
  for (const medicine of medicines) {
    await scheduleMedicineReminders(medicine);
  }
  console.log("[ReminderScheduler] All reminders restored");
}

/**
 * Schedule a test reminder (1 minute from now).
 * Used by: the Test Reminder button in Settings.
 *
 * This uses the EXACT SAME scheduleReminder() function as medicine reminders.
 */
export async function scheduleTestReminder(): Promise<{ ok: boolean; error?: string }> {
  console.log("[ReminderScheduler] Test reminder requested");

  // Ensure permission first.
  const granted = await requestPermission();
  if (!granted) {
    return {
      ok: false,
      error: "Notification permission denied. Please allow notifications in your browser settings.",
    };
  }

  await scheduleReminder({
    id: "test-reminder",
    delayMs: 60_000, // 1 minute
    title: "💊 Test Reminder",
    body: "This is a test notification. Your medicine reminders will appear like this.",
    tag: "test-reminder",
    payload: { test: "true" },
  });

  console.log("[ReminderScheduler] Test reminder scheduled — fires in 1 minute");
  return { ok: true };
}
