"use client";

import { useEffect, useRef } from "react";
import { useAppStore } from "@/lib/app/store";
import {
  scheduleMedicineReminders,
  cancelMedicineReminders,
  cancelAllReminders,
  restoreReminders,
  requestPermission,
} from "@/lib/app/reminder-scheduler";
import type { Medicine } from "@/lib/app/types";

/**
 * Reminder scheduler bridge component.
 *
 * This component is the glue between the Zustand store and the
 * ReminderScheduler service. It:
 *
 * 1. On app startup: requests permission (if enabled) + restores all reminders.
 * 2. On medicine add/edit: schedules the new/updated reminders.
 * 3. On medicine edit: cancels old reminders first, then schedules new ones.
 * 4. On medicine delete: cancels the deleted medicine's reminders.
 * 5. On notifications disabled: cancels all reminders.
 * 6. Listens for SW notification-click messages (Take / Snooze).
 *
 * ALL features use the same ReminderScheduler — there is no separate path
 * for test reminders vs medicine reminders.
 */
export function NotificationScheduler() {
  const enabled = useAppStore((s) => s.settings.notificationsEnabled);
  const medicines = useAppStore((s) => s.medicines);
  const markTaken = useAppStore((s) => s.markTaken);

  const prevMedicinesRef = useRef<Medicine[]>([]);

  // ── 1. On startup: permission + restore ──────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function init() {
      console.log("[ReminderScheduler] App startup — restoring reminders");

      // Restore all medicine reminders (regardless of enabled — the SW
      // holds them and will fire when permission is granted).
      await restoreReminders(medicines);

      if (!enabled) {
        console.log("[ReminderScheduler] Notifications disabled — skipping permission");
        return;
      }

      // Request permission if enabled.
      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "default") {
          const granted = await requestPermission();
          if (!granted || cancelled) {
            console.warn("[ReminderScheduler] Permission not granted");
            return;
          }
          console.log("[ReminderScheduler] Permission granted");
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // ── 2/3/4. On medicine change: schedule new, cancel old/deleted ──────────
  useEffect(() => {
    const prevMedicines = prevMedicinesRef.current;
    const prevMap = new Map(prevMedicines.map((m) => [m.id, m]));
    const currentIds = new Set(medicines.map((m) => m.id));

    for (const m of medicines) {
      const prev = prevMap.get(m.id);
      if (!prev) {
        // Added.
        console.log("[ReminderScheduler] Medicine saved:", m.name, "| times:", m.times.join(", "));
        void scheduleMedicineReminders(m);
      } else if (
        JSON.stringify(prev.times) !== JSON.stringify(m.times) ||
        prev.name !== m.name ||
        prev.dosage !== m.dosage ||
        prev.notes !== m.notes
      ) {
        // Edited — cancel old, schedule new.
        console.log(
          "[ReminderScheduler] Medicine edited:", m.name,
          "| old:", prev.times.join(", "), "→ new:", m.times.join(", "),
        );
        void cancelMedicineReminders(prev).then(() => scheduleMedicineReminders(m));
      }
    }

    // Deleted.
    for (const m of prevMedicines) {
      if (!currentIds.has(m.id)) {
        console.log("[ReminderScheduler] Medicine deleted:", m.name);
        void cancelMedicineReminders(m);
      }
    }

    prevMedicinesRef.current = medicines;
  }, [medicines]);

  // ── 5. Cancel all when notifications are disabled ────────────────────────
  useEffect(() => {
    if (!enabled) {
      void cancelAllReminders();
    }
  }, [enabled]);

  // ── 6. Listen for SW notification-click messages ─────────────────────────
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    function onMessage(event: MessageEvent) {
      const data = event.data;
      if (!data || data.type !== "notification-click") return;

      const { action, data: payload } = data;
      if (!payload) return;

      if (action === "take") {
        const { medicineId, scheduledTime } = payload;
        if (medicineId && scheduledTime) {
          console.log("[ReminderScheduler] Take pressed:", medicineId, scheduledTime);
          markTaken(medicineId, scheduledTime);
        }
      } else if (action === "snooze") {
        console.log("[ReminderScheduler] Snooze pressed:", payload.medicineId);
      }
    }

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [markTaken]);

  return null;
}
