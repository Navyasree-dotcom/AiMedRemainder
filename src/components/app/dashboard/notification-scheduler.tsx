"use client";

import { useEffect, useRef } from "react";
import { useAppStore } from "@/lib/app/store";
import {
  getPermission,
  notificationsSupported,
  sendMedicineReminder,
} from "@/lib/app/notifications";
import { todayKey, nowHM } from "@/lib/app/utils";

/**
 * Periodically checks all medicines and fires a browser notification when a
 * scheduled reminder time is reached and the dose hasn't been taken yet.
 */
export function NotificationScheduler() {
  const enabled = useAppStore((s) => s.settings.notificationsEnabled);
  const medicines = useAppStore((s) => s.medicines);
  const history = useAppStore((s) => s.history);
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;
    if (!notificationsSupported() || getPermission() !== "granted") return;

    function check() {
      const today = todayKey();
      const now = nowHM();
      const takenKeys = new Set(
        history
          .filter((h) => h.date === today && h.status === "Taken")
          .map((h) => `${h.medicineId}|${h.scheduledTime}`),
      );

      for (const med of medicines) {
        if (!med.times.includes(now)) continue;
        if (takenKeys.has(`${med.id}|${now}`)) continue;
        const fireKey = `${today}|${med.id}|${now}`;
        if (firedRef.current.has(fireKey)) continue;
        firedRef.current.add(fireKey);
        sendMedicineReminder(med.name);
      }
    }

    // Check immediately and then every 20 seconds.
    check();
    const id = setInterval(check, 20_000);
    return () => clearInterval(id);
  }, [enabled, medicines, history]);

  // Cleanup fired set memory when it grows.
  useEffect(() => {
    if (firedRef.current.size > 500) {
      firedRef.current = new Set();
    }
  }, []);

  return null;
}
