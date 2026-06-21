"use client";

import { useEffect, useRef, useCallback } from "react";
import { useDadCareStore } from "@/lib/dadcare/store";
import { todayKey, nowHM } from "@/lib/dadcare/utils";
import { isNativeApp } from "@/lib/dadcare/platform";
import {
  initNativeNotifications,
  scheduleAllReminders,
  cancelDoseReminders,
  rescheduleReminders,
  setNotificationActionCallback,
  areNativeNotificationsReady,
} from "@/lib/dadcare/native-notifications";
import {
  getPermission,
  notificationsSupported,
  sendMedicineReminder,
} from "@/lib/dadcare/notifications";
import { syncSchedulesToSW, notifySWTaken, hasNotificationPermission } from "@/lib/dadcare/pwa";

// ─── Web (PWA) Scheduler ─────────────────────────────────────────────────────

function WebNotificationScheduler() {
  const enabled = useDadCareStore((s) => s.settings.notificationsEnabled);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);

  const firedRef = useRef<Set<string>>(new Set());
  const secondAlertsRef = useRef<Set<string>>(new Set());
  const urgentAlertsRef = useRef<Set<string>>(new Set());
  const lastSecondRef = useRef<string>("");
  const lastCheckRef = useRef<number>(0);

  // Sync schedules to Service Worker whenever medicines change
  useEffect(() => {
    if (!enabled || !hasNotificationPermission()) return;

    const today = todayKey();
    const now = new Date();
    const schedules = [];

    for (const med of medicines) {
      for (const time of med.times) {
        const [h, m] = time.split(":").map(Number);
        const fireTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime();
        if (fireTime > Date.now()) {
          schedules.push({
            id: `${med.id}|${time}`,
            medicineId: med.id,
            medicineName: med.name,
            time,
            fireTime,
          });
        }
      }
    }

    syncSchedulesToSW(schedules);
  }, [enabled, medicines]);

  // Listen for mark-taken events from SW notification actions
  useEffect(() => {
    function handleSWMarkTaken(event: CustomEvent) {
      const { medicineId, scheduledTime, date } = event.detail;
      markTaken(medicineId, scheduledTime, date);
      notifySWTaken(medicineId, scheduledTime);
    }

    window.addEventListener("dadcare-mark-taken", handleSWMarkTaken as EventListener);
    return () => {
      window.removeEventListener("dadcare-mark-taken", handleSWMarkTaken as EventListener);
    };
  }, [markTaken]);

  // Notify SW when a dose is marked taken (cancel pending reminders)
  useEffect(() => {
    if (history.length > 0) {
      const latest = history[0];
      if (latest.status === "Taken") {
        notifySWTaken(latest.medicineId, latest.scheduledTime);
      }
    }
  }, [history]);

  const check = useCallback(() => {
    const today = todayKey();
    const now = nowHM();

    const nowMs = Date.now();
    if (nowMs - lastCheckRef.current < 1000) return;
    lastCheckRef.current = nowMs;

    if (now !== lastSecondRef.current) {
      lastSecondRef.current = now;
    }

    const takenKeys = new Set(
      history
        .filter((h) => h.date === today && h.status === "Taken")
        .map((h) => `${h.medicineId}|${h.scheduledTime}`),
    );

    const currentMinutes = timeToMinutes(now);

    for (const med of medicines) {
      for (const time of med.times) {
        const schedMinutes = timeToMinutes(time);
        const diffMin = currentMinutes - schedMinutes;
        const isTaken = takenKeys.has(`${med.id}|${time}`);

        // Normal reminder: at exact scheduled time (within 0-1 min)
        if (diffMin >= 0 && diffMin <= 1 && !isTaken) {
          const fireKey = `${today}|${med.id}|${time}|normal`;
          if (!firedRef.current.has(fireKey)) {
            firedRef.current.add(fireKey);
            sendMedicineReminder(med.name, med.id, time, today, "normal");
          }
        }

        // Second reminder: at +15 minutes
        if (diffMin >= 15 && diffMin <= 16 && !isTaken) {
          const fireKey = `${today}|${med.id}|${time}|second`;
          if (!secondAlertsRef.current.has(fireKey)) {
            secondAlertsRef.current.add(fireKey);
            sendMedicineReminder(med.name, med.id, time, today, "second");
          }
        }

        // Urgent reminder: at +30 minutes
        if (diffMin >= 30 && diffMin <= 31 && !isTaken) {
          const fireKey = `${today}|${med.id}|${time}|urgent`;
          if (!urgentAlertsRef.current.has(fireKey)) {
            urgentAlertsRef.current.add(fireKey);
            sendMedicineReminder(med.name, med.id, time, today, "urgent");
          }
        }

        // Clear alerts if medicine was taken
        if (isTaken) {
          firedRef.current.delete(`${today}|${med.id}|${time}|normal`);
          secondAlertsRef.current.delete(`${today}|${med.id}|${time}|second`);
          urgentAlertsRef.current.delete(`${today}|${med.id}|${time}|urgent`);
        }
      }
    }

    // Memory cleanup
    if (firedRef.current.size > 500) firedRef.current = new Set();
    if (secondAlertsRef.current.size > 500) secondAlertsRef.current = new Set();
    if (urgentAlertsRef.current.size > 500) urgentAlertsRef.current = new Set();
  }, [enabled, medicines, history]);

  useEffect(() => {
    if (!enabled) return;
    if (!notificationsSupported() || getPermission() !== "granted") return;

    check();
    const id = setInterval(check, 5_000);
    return () => clearInterval(id);
  }, [enabled, check]);

  // Update app badge based on pending doses
  useEffect(() => {
    if (!enabled || !("setAppBadge" in navigator)) return;

    const today = todayKey();
    const takenKeys = new Set(
      history
        .filter((h) => h.date === today && h.status === "Taken")
        .map((h) => `${h.medicineId}|${h.scheduledTime}`),
    );

    const now = nowHM();
    const nowMin = timeToMinutes(now);
    let pendingCount = 0;

    for (const med of medicines) {
      for (const time of med.times) {
        const schedMin = timeToMinutes(time);
        if (schedMin <= nowMin && !takenKeys.has(`${med.id}|${time}`)) {
          pendingCount++;
        }
      }
    }

    try {
      if (pendingCount > 0) {
        (navigator as unknown as { setAppBadge: (count: number) => void }).setAppBadge(pendingCount);
      } else {
        (navigator as unknown as { clearAppBadge: () => void }).clearAppBadge();
      }
    } catch {
      // Badge API not supported
    }
  }, [enabled, medicines, history]);

  return null;
}

// ─── Native (Capacitor Android) Scheduler ─────────────────────────────────────

function NativeNotificationScheduler() {
  const enabled = useDadCareStore((s) => s.settings.notificationsEnabled);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);
  const initializedRef = useRef(false);

  // Get today's history for the native scheduler
  const today = todayKey();
  const todayHistory = history.filter((h) => h.date === today);

  // Initialize native notifications once
  useEffect(() => {
    if (!enabled || initializedRef.current) return;

    (async () => {
      const ok = await initNativeNotifications();
      initializedRef.current = ok;

      if (ok) {
        // Schedule all reminders after initialization
        await scheduleAllReminders(
          medicines.map((m) => ({ id: m.id, name: m.name, times: m.times })),
          todayHistory.map((h) => ({
            medicineId: h.medicineId,
            scheduledTime: h.scheduledTime,
            status: h.status,
          })),
        );
      }
    })();
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Set up action callback (Mark Taken / Snooze)
  useEffect(() => {
    if (!enabled || !initializedRef.current) return;

    setNotificationActionCallback((data) => {
      if (data.action === "mark-taken") {
        markTaken(data.medicineId, data.scheduledTime, data.date);
      }
      // Snooze is handled inside native-notifications.ts
    });
  }, [enabled, markTaken]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-schedule when medicines or history changes (after initial init)
  useEffect(() => {
    if (!enabled || !initializedRef.current) return;

    (async () => {
      const ready = await areNativeNotificationsReady();
      if (ready) {
        await rescheduleReminders(
          medicines.map((m) => ({ id: m.id, name: m.name, times: m.times })),
          todayHistory.map((h) => ({
            medicineId: h.medicineId,
            scheduledTime: h.scheduledTime,
            status: h.status,
          })),
        );
      }
    })();
  }, [enabled, medicines, todayHistory.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cancel specific dose reminders when marked as taken
  useEffect(() => {
    if (!enabled || !initializedRef.current) return;

    if (history.length > 0) {
      const latest = history[0];
      if (latest.status === "Taken") {
        cancelDoseReminders(latest.medicineId, latest.scheduledTime, latest.date);
      }
    }
  }, [enabled, history]);

  // Re-schedule on app resume (from background)
  useEffect(() => {
    if (!isNativeApp()) return;

    let resumeListener: any = null;

    (async () => {
      try {
        // Dynamic import to avoid web bundling issues
        const { App } = await import("@capacitor/app");
        resumeListener = await App.addListener("resume", async () => {
          console.log("[DadCare Native] App resumed - re-scheduling reminders");
          if (enabled && initializedRef.current) {
            const ready = await areNativeNotificationsReady();
            if (ready) {
              const today = todayKey();
              const todayH = history.filter((h) => h.date === today);
              await rescheduleReminders(
                medicines.map((m) => ({ id: m.id, name: m.name, times: m.times })),
                todayH.map((h) => ({
                  medicineId: h.medicineId,
                  scheduledTime: h.scheduledTime,
                  status: h.status,
                })),
              );
            }
          }
        });
      } catch {
        // Not running in Capacitor
      }
    })();

    return () => {
      resumeListener?.remove();
    };
  }, [enabled, medicines, history]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

// ─── Main Scheduler (routes to Web or Native) ────────────────────────────────

/**
 * Advanced notification scheduler that automatically selects between:
 * - **Native Android notifications** (when running in Capacitor)
 * - **Web Service Worker notifications** (when running as PWA in browser)
 *
 * Native notifications work when:
 * - The app is completely closed
 * - The screen is locked
 * - The user is in another app
 * - After device restart (via boot receiver)
 */
export function NotificationScheduler() {
  if (isNativeApp()) {
    return <NativeNotificationScheduler />;
  }
  return <WebNotificationScheduler />;
}

function timeToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}