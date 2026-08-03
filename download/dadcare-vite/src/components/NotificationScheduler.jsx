import React, { useEffect, useRef, useCallback } from "react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import { todayKey, nowHM, timeToMinutes } from "@/lib/utils";
import { sendMedicineReminder } from "@/lib/notifications";
import { syncSchedulesToSW, notifySWTaken } from "@/lib/pwa";

/**
 * Invisible component that polls every 5 seconds and fires medicine
 * reminder notifications at the right time.  It also:
 *   • syncs schedules to the Service Worker whenever medicines change
 *   • listens for "dadcare-mark-taken" events (from SW notification actions)
 *   • updates the app badge with the pending-dose count
 *
 * @returns {null}
 */
export default function NotificationScheduler() {
  const settings = useDadCareStore((s) => s.settings);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const hasHydrated = useDadCareStore((s) => s.hasHydrated);
  const markTaken = useDadCareStore((s) => s.markTaken);

  // Refs to track which alerts have already fired (survive re-renders)
  const firedRef = useRef(new Set());
  const secondAlertsRef = useRef(new Set());
  const urgentAlertsRef = useRef(new Set());

  // ── Build the schedule array and sync to Service Worker ───────
  useEffect(() => {
    if (!hasHydrated) return;

    const schedules = medicines.map((med) => ({
      medicineId: med.id,
      name: med.name,
      dosage: med.dosage,
      times: med.times,
    }));

    syncSchedulesToSW(schedules);
  }, [medicines, hasHydrated]);

  // ── Listen for mark-taken events dispatched by the Service Worker ──
  useEffect(() => {
    function handleMarkTaken(event) {
      const { medicineId, scheduledTime, date } = event.detail || {};
      if (medicineId && scheduledTime) {
        markTaken(medicineId, scheduledTime, date);
      }
    }

    window.addEventListener("dadcare-mark-taken", handleMarkTaken);
    return () => window.removeEventListener("dadcare-mark-taken", handleMarkTaken);
  }, [markTaken]);

  // ── Main check loop ──────────────────────────────────────────
  const check = useCallback(() => {
    if (!settings.notificationsEnabled) return;
    if (medicines.length === 0) return;

    const dateKey = todayKey();
    const currentHM = nowHM();
    const currentMinutes = timeToMinutes(currentHM);

    // Build a set of already-taken dose keys for today
    const takenDoses = new Set();
    for (const entry of history) {
      if (entry.date === dateKey && entry.status === "Taken") {
        takenDoses.add(`${entry.medicineId}|${entry.scheduledTime}`);
      }
    }

    // Clear fired alerts for doses that have since been taken
    for (const key of firedRef.current) {
      if (takenDoses.has(key)) {
        firedRef.current.delete(key);
        secondAlertsRef.current.delete(key);
        urgentAlertsRef.current.delete(key);
      }
    }

    // Track pending count for badge
    let pendingCount = 0;

    for (const med of medicines) {
      if (!med.times || med.times.length === 0) continue;

      for (const scheduledTime of med.times) {
        const doseKey = `${med.id}|${scheduledTime}`;

        // Already taken → skip
        if (takenDoses.has(doseKey)) continue;

        const scheduledMinutes = timeToMinutes(scheduledTime);
        const diffMin = currentMinutes - scheduledMinutes;

        // Count how many are pending (scheduled time has passed but not taken)
        if (diffMin >= 0) {
          pendingCount++;
        }

        // ── Normal reminder: 0 or 1 minute after scheduled time ──
        if ((diffMin === 0 || diffMin === 1) && !firedRef.current.has(doseKey)) {
          firedRef.current.add(doseKey);
          sendMedicineReminder(med.name, med.id, scheduledTime, dateKey, "reminder");
        }

        // ── Second alert: 15-16 minutes after scheduled time ──
        if ((diffMin === 15 || diffMin === 16) && !secondAlertsRef.current.has(doseKey)) {
          secondAlertsRef.current.add(doseKey);
          sendMedicineReminder(med.name, med.id, scheduledTime, dateKey, "reminder");
        }

        // ── Urgent alert: 30-31 minutes after scheduled time ──
        if ((diffMin === 30 || diffMin === 31) && !urgentAlertsRef.current.has(doseKey)) {
          urgentAlertsRef.current.add(doseKey);
          sendMedicineReminder(med.name, med.id, scheduledTime, dateKey, "urgent");
        }
      }
    }

    // ── Update app badge ───────────────────────────────────────
    if ("setAppBadge" in navigator) {
      try {
        if (pendingCount > 0) {
          navigator.setAppBadge(pendingCount);
        } else {
          navigator.clearAppBadge();
        }
      } catch {
        // Badge API not supported or denied – ignore
      }
    }
  }, [settings.notificationsEnabled, medicines, history]);

  // Run the check every 5 seconds
  useEffect(() => {
    if (!hasHydrated) return;

    // Fire immediately on first hydrate, then every 5 s
    check();
    const id = setInterval(check, 5000);
    return () => clearInterval(id);
  }, [check, hasHydrated]);

  // ── When a dose is marked taken, notify the Service Worker ───
  useEffect(() => {
    if (!hasHydrated) return;

    const dateKey = todayKey();
    const takenToday = history.filter(
      (e) => e.date === dateKey && e.status === "Taken"
    );

    // Notify SW for each newly taken entry (we simply re-notify all taken today;
    // the SW will ignore duplicates / already-cancelled tags)
    for (const entry of takenToday) {
      notifySWTaken(entry.medicineId, entry.scheduledTime);
    }
  }, [history, hasHydrated]);

  return null;
}