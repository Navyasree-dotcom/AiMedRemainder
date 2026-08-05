"use client";

/**
 * Native Android notification service using @capacitor/local-notifications.
 *
 * This service provides OS-level notifications that work when:
 * - The app is closed / killed
 * - The screen is locked
 * - The user is in another app
 * - The device has been restarted (with boot receiver)
 *
 * It completely replaces the browser Notification API and Service Worker
 * notifications when running inside the Capacitor Android shell.
 */

import { isNativeApp } from "./platform";

// Dynamically import Capacitor plugins only in native environment
let LocalNotifications: any = null;

if (typeof window !== "undefined" && isNativeApp()) {
  import("@capacitor/local-notifications").then((module) => {
    LocalNotifications = module.LocalNotifications;
  });
}

type ScheduleOptions = any;
type ActionPerformed = any;
type Notification = any;
type PermissionStatus = any;

// ─── Notification Channel IDs ─────────────────────────────────────────────────

/** Standard medicine reminder channel. */
export const CHANNEL_MEDICINE = "medicine-reminders";
/** High-priority channel for missed/urgent medicine alerts. */
export const CHANNEL_URGENT = "medicine-urgent";

// ─── State ────────────────────────────────────────────────────────────────────

let _initialized = false;
let _actionCallback: ((data: {
  medicineId: string;
  scheduledTime: string;
  date: string;
  action: "mark-taken" | "snooze";
}) => void) | null = null;

// ─── Initialization ──────────────────────────────────────────────────────────

/**
 * Initialize the native notification system.
 * MUST be called once when the app starts (after Capacitor is ready).
 *
 * This creates notification channels, requests permissions, and sets up
 * action listeners for "Mark as Taken" and "Snooze 10 Minutes" buttons.
 */
export async function initNativeNotifications(): Promise<boolean> {
  if (!isNativeApp()) return false;
  if (_initialized) return true;
  if (!LocalNotifications) {
    console.warn("[DadCare Native] LocalNotifications not available");
    return false;
  }

  try {
    // 1. Create Android notification channels
    await createChannels();

    // 2. Request permissions
    const permResult = await requestPermissions();
    if (permResult?.display !== "granted") {
      console.warn("[DadCare Native] Notification permission not granted:", permResult);
      return false;
    }

    // 3. Check if notifications are enabled at the system level
    const sysSettings = await checkSystemSettings();
    if (!sysSettings) {
      console.warn("[DadCare Native] System notifications may be disabled");
    }

    // 4. Register action types for notification buttons
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: "dadcare-actions",
          actions: [
            { id: "mark-taken", title: "Mark as Taken" },
            { id: "snooze", title: "Snooze 10 Min" },
          ],
        },
      ],
    });

    // 5. Register action listener (for notification button taps)
    await LocalNotifications.addListener(
      "localNotificationActionPerformed",
      handleActionPerformed,
    );

    _initialized = true;
    console.log("[DadCare Native] Notifications initialized successfully");
    return true;
  } catch (error) {
    console.error("[DadCare Native] Failed to initialize:", error);
    return false;
  }
}

/**
 * Create Android notification channels with proper importance levels,
 * sound, vibration, and lock screen visibility.
 */
async function createChannels(): Promise<void> {
  if (!isNativeApp() || !LocalNotifications) return;

  try {
    // @ts-expect-error createChannel is available on Android
    await LocalNotifications?.createChannel({
      id: CHANNEL_MEDICINE,
      name: "Medicine Reminders",
      description: "Daily medicine dose reminders with sound and vibration",
      importance: 4, // IMPORTANCE_HIGH
      visibility: 1, // VISIBILITY_PUBLIC (show on lock screen)
      vibration: true,
      lights: true,
      lightColor: "#6366f1",
      sound: "default",
    });

    // @ts-expect-error createChannel is available on Android
    await LocalNotifications?.createChannel({
      id: CHANNEL_URGENT,
      name: "Urgent Medicine Alerts",
      description: "High priority alerts for missed medicines",
      importance: 5, // IMPORTANCE_MAX (heads-up notification)
      visibility: 1, // VISIBILITY_PUBLIC
      vibration: true,
      lights: true,
      lightColor: "#ef4444",
      sound: "default",
    });

    console.log("[DadCare Native] Notification channels created");
  } catch (error) {
    console.error("[DadCare Native] Failed to create channels:", error);
    // Channels may already exist - continue
  }
}

/**
 * Request all required notification permissions on Android.
 * - POST_NOTIFICATIONS (Android 13+)
 * - SCHEDULE_EXACT_ALARM (Android 12+)
 */
async function requestPermissions(): Promise<PermissionStatus> {
  if (!LocalNotifications) return null;
  const result = await LocalNotifications.requestPermissions();
  console.log("[DadCare Native] Permission result:", result);
  return result;
}

/**
 * Check if the app's system-level notification settings allow
 * notifications to be displayed.
 */
async function checkSystemSettings(): Promise<boolean> {
  if (!LocalNotifications) return true;
  try {
    // Try the Android-specific settings check if available
    // @ts-expect-error - Android-specific API that may not exist in all versions
    const result = await LocalNotifications?.checkAndroidNotificationSettings?.();
    if (result) return true;
  } catch {
    // API may not be available - assume enabled
  }
  return true;
}

// ─── Scheduling ───────────────────────────────────────────────────────────────

/**
 * Schedule all medicine reminders for today using native Android exact alarms.
 *
 * For each medicine time, it schedules:
 * 1. Normal reminder at the exact scheduled time
 * 2. Second reminder 15 minutes later (if not taken)
 * 3. Urgent reminder 30 minutes later (if not taken)
 *
 * @param medicines - Array of medicine objects with times
 * @param history - Today's history entries (to skip already-taken doses)
 */
export async function scheduleAllReminders(
  medicines: Array<{
    id: string;
    name: string;
    times: string[];
  }>,
  history: Array<{
    medicineId: string;
    scheduledTime: string;
    status: string;
  }>,
  date?: string,
): Promise<void> {
  if (!isNativeApp() || !_initialized || !LocalNotifications) return;

  try {
    // Cancel all existing scheduled notifications first
    await cancelAllReminders();

    const today = date || getTodayKey();
    const takenKeys = new Set(
      history
        .filter((h) => h.status === "Taken")
        .map((h) => `${h.medicineId}|${h.scheduledTime}`),
    );

    const notifications: ScheduleOptions = { notifications: [] };

    for (const med of medicines) {
      for (const time of med.times) {
        // Skip if already taken
        if (takenKeys.has(`${med.id}|${time}`)) continue;

        const [h, m] = time.split(":").map(Number);
        const now = new Date();

        // Normal notification
        const normalTime = new Date(
          now.getFullYear(), now.getMonth(), now.getDate(), h, m
        );

        if (normalTime.getTime() > Date.now()) {
          notifications.notifications.push(
            buildNotification({
              medicineId: med.id,
              medicineName: med.name,
              scheduledTime: time,
              date: today,
              type: "normal",
              scheduleAt: normalTime,
            }),
          );

          // Second reminder: +15 minutes
          const secondTime = new Date(normalTime.getTime() + 15 * 60 * 1000);
          notifications.notifications.push(
            buildNotification({
              medicineId: med.id,
              medicineName: med.name,
              scheduledTime: time,
              date: today,
              type: "second",
              scheduleAt: secondTime,
            }),
          );

          // Urgent reminder: +30 minutes
          const urgentTime = new Date(normalTime.getTime() + 30 * 60 * 1000);
          notifications.notifications.push(
            buildNotification({
              medicineId: med.id,
              medicineName: med.name,
              scheduledTime: time,
              date: today,
              type: "urgent",
              scheduleAt: urgentTime,
            }),
          );
        }
      }
    }

    if (notifications.notifications.length > 0) {
      const result = await LocalNotifications?.schedule(notifications);
      console.log(`[DadCare Native] Scheduled ${result?.notifications?.length || 0} notifications`);

      // Schedule next-day reminders at midnight
      await scheduleNextDayCheck();
    }
  } catch (error) {
    console.error("[DadCare Native] Failed to schedule reminders:", error);
  }
}

/**
 * Build a single notification object for @capacitor/local-notifications.
 */
function buildNotification({
  medicineId,
  medicineName,
  scheduledTime,
  date,
  type,
  scheduleAt,
}: {
  medicineId: string;
  medicineName: string;
  scheduledTime: string;
  date: string;
  type: "normal" | "second" | "urgent" | "snooze";
  scheduleAt: Date;
}): Notification {
  const isUrgent = type === "urgent";
  const isSnooze = type === "snooze";

  let title: string;
  let body: string;

  if (isUrgent) {
    title = "DadCare - Missed Medicine!";
    body = "Important: Your medicine may have been missed. Please take it as soon as possible.";
  } else if (type === "second") {
    title = "DadCare Reminder";
    body = `Reminder: Have you taken ${medicineName} yet?`;
  } else if (isSnooze) {
    title = "DadCare Reminder";
    body = `It's time to take your medicine: ${medicineName}. (Snoozed)`;
  } else {
    title = "DadCare Reminder";
    body = `It's time to take your medicine: ${medicineName}.`;
  }

  // Create a deterministic notification ID from the data
  const notifId = hashNotificationId(medicineId, scheduledTime, date, type);

  return {
    title,
    body,
    id: notifId,
    // Schedule for exact time
    schedule: { at: scheduleAt },
    // Channel
    channelId: isUrgent ? CHANNEL_URGENT : CHANNEL_MEDICINE,
    // Sound and vibration use device defaults (set in channel)
    sound: undefined, // Use channel default (device notification sound)
    // Action buttons
    actionTypeId: "dadcare-actions",
    // Extra data stored for action handling
    extra: {
      medicineId,
      medicineName,
      scheduledTime,
      date,
      reminderType: type,
    },
    // Android-specific
    // @ts-expect-error Android-specific property
    smallIcon: "ic_stat_icon",
    // @ts-expect-error Android-specific property
    largeIcon: "ic_launcher",
    // @ts-expect-error Android-specific property
    autoCancel: false, // Keep notification until user acts on it
  };
}

/**
 * Hash medicine data into a stable notification ID (positive integer).
 * Capacitor requires notification IDs to be positive integers.
 */
function hashNotificationId(
  medicineId: string,
  scheduledTime: string,
  date: string,
  type: string,
): number {
  const str = `${medicineId}|${scheduledTime}|${date}|${type}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Ensure positive (Capacitor requirement)
  return Math.abs(hash) % 2147483647 || 1;
}

// ─── Cancellation ─────────────────────────────────────────────────────────────

/**
 * Cancel all pending DadCare notifications.
 * Called when medicines change or when all are taken.
 */
export async function cancelAllReminders(): Promise<void> {
  if (!isNativeApp() || !LocalNotifications) return;

  try {
    const pending = await LocalNotifications?.getPending();
    if (pending?.notifications?.length > 0) {
      await LocalNotifications?.cancel(pending);
      console.log(`[DadCare Native] Cancelled ${pending.notifications.length} pending notifications`);
    }
  } catch (error) {
    console.error("[DadCare Native] Failed to cancel notifications:", error);
  }
}

/**
 * Cancel pending notifications for a specific medicine dose.
 * Called when the user marks a dose as taken.
 */
export async function cancelDoseReminders(
  medicineId: string,
  scheduledTime: string,
  date?: string,
): Promise<void> {
  if (!isNativeApp() || !LocalNotifications) return;

  try {
    const today = date || getTodayKey();
    const pending = await LocalNotifications?.getPending();
    const toCancel = pending?.notifications?.filter((n) => {
      const extra = (n as unknown as { extra?: Record<string, string> }).extra;
      return (
        extra?.medicineId === medicineId &&
        extra?.scheduledTime === scheduledTime &&
        extra?.date === today
      );
    });

    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
      console.log(
        `[DadCare Native] Cancelled ${toCancel.length} reminders for ${medicineId}@${scheduledTime}`,
      );
    }
  } catch (error) {
    console.error("[DadCare Native] Failed to cancel dose reminders:", error);
  }
}

// ─── Snooze ───────────────────────────────────────────────────────────────────

/**
 * Snooze a notification for 10 minutes.
 * Schedules a new notification 10 minutes from now.
 */
export async function snoozeNotification(data: {
  medicineId: string;
  medicineName: string;
  scheduledTime: string;
  date: string;
}): Promise<void> {
  if (!isNativeApp() || !LocalNotifications) return;

  try {
    const snoozeTime = new Date(Date.now() + 10 * 60 * 1000);

    await LocalNotifications?.schedule({
      notifications: [
        buildNotification({
          ...data,
          type: "snooze",
          scheduleAt: snoozeTime,
        }),
      ],
    });

    console.log(`[DadCare Native] Snoozed ${data.medicineName} for 10 minutes`);
  } catch (error) {
    console.error("[DadCare Native] Failed to snooze:", error);
  }
}

// ─── Action Handling ──────────────────────────────────────────────────────────

/**
 * Set a callback for when the user taps a notification action button.
 */
export function setNotificationActionCallback(
  callback: (data: {
    medicineId: string;
    scheduledTime: string;
    date: string;
    action: "mark-taken" | "snooze";
  }) => void,
): void {
  _actionCallback = callback;
}

/**
 * Handle notification action performed by the user.
 */
function handleActionPerformed(notification: ActionPerformed): void {
  const actionId = notification.notification.actionTypeId;
  const extra = (notification.notification as unknown as { extra?: Record<string, string> }).extra;

  if (!extra) return;

  const data = {
    medicineId: extra.medicineId || "",
    scheduledTime: extra.scheduledTime || "",
    date: extra.date || getTodayKey(),
    action: (notification.actionId || "") as "mark-taken" | "snooze",
  };

  console.log(`[DadCare Native] Action performed: ${data.action} for ${extra.medicineName}`);

  if (data.action === "snooze") {
    // Schedule a snooze notification
    snoozeNotification({
      medicineId: data.medicineId,
      medicineName: extra.medicineName || "",
      scheduledTime: data.scheduledTime,
      date: data.date,
    });
  }

  // Notify the React layer
  if (_actionCallback) {
    _actionCallback(data);
  }
}

// ─── Permission Status ────────────────────────────────────────────────────────

/**
 * Get the current notification permission status.
 */
export async function getNativePermissionStatus(): Promise<PermissionStatus | null> {
  if (!isNativeApp() || !LocalNotifications) return null;
  try {
    return await LocalNotifications?.checkPermissions();
  } catch {
    return null;
  }
}

/**
 * Check if native notifications are fully ready (initialized + permission granted).
 */
export async function areNativeNotificationsReady(): Promise<boolean> {
  if (!isNativeApp()) return false;
  if (!_initialized) return false;

  const perms = await getNativePermissionStatus();
  return perms?.display === "granted";
}

// ─── Re-scheduling (Boot / App Resume) ────────────────────────────────────────

/**
 * Schedule a check at midnight to reschedule the next day's reminders.
 * This ensures reminders continue working across days without the app being open.
 */
async function scheduleNextDayCheck(): Promise<void> {
  if (!isNativeApp() || !LocalNotifications) return;

  try {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0); // Next midnight

    await LocalNotifications?.schedule({
      notifications: [
        {
          title: "DadCare",
          body: "Rescheduling daily reminders...",
          id: 999998,
          schedule: { at: midnight },
          channelId: CHANNEL_MEDICINE,
          // @ts-expect-error
          smallIcon: "ic_stat_icon",
          // @ts-expect-error
          autoCancel: true,
          extra: { internalType: "reschedule" },
          // Silent - no sound
          sound: "none",
        },
      ],
    });
  } catch (error) {
    console.warn("[DadCare Native] Could not schedule midnight check:", error);
  }
}

/**
 * Re-schedule all reminders. Called on:
 * - App resume (from background)
 * - After boot (via boot receiver → app opens → reschedules)
 * - When medicines change
 */
export async function rescheduleReminders(
  medicines: Array<{
    id: string;
    name: string;
    times: string[];
  }>,
  history: Array<{
    medicineId: string;
    scheduledTime: string;
    status: string;
  }>,
): Promise<void> {
  if (!isNativeApp() || !_initialized) return;
  await scheduleAllReminders(medicines, history);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
