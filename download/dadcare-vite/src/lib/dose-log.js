import { doseStatusFor, todayKey, nowHM, uid } from "./utils";

/**
 * Builds a flat array of dose log entries for the given medicines across the given dates.
 *
 * @param {Array} medicines  - Array of medicine objects from the store
 * @param {Array} history    - Array of history entries from the store
 * @param {Array} dates      - Array of YYYY-MM-DD date key strings
 * @returns {Array} Array of dose log entry objects
 */
export function buildDoseLog(medicines, history, dates) {
  if (!medicines || !dates) return [];

  const logs = [];
  const now = nowHM();

  for (let m = 0; m < medicines.length; m++) {
    const med = medicines[m];
    const medHistory = history
      ? history.filter((h) => h.medicineId === med.id && h.status === "Taken")
      : [];

    for (let d = 0; d < dates.length; d++) {
      const dateKey = dates[d];
      const times = med.times || [];

      for (let t = 0; t < times.length; t++) {
        const scheduledTime = times[t];
        const dateTakenEntries = medHistory.filter(
          (h) => h.date === dateKey && h.scheduledTime === scheduledTime
        );

        const status = doseStatusFor(dateKey, scheduledTime, dateTakenEntries, now);

        const entry = {
          id: uid(),
          medicineId: med.id,
          medicineName: med.name,
          dosage: med.dosage || "",
          type: med.type || "Tablet",
          date: dateKey,
          scheduledTime,
          status,
          timeTaken: dateTakenEntries.length > 0 ? dateTakenEntries[0].timeTaken : undefined,
        };

        logs.push(entry);
      }
    }
  }

  return logs;
}

/**
 * Computes daily statistics for today's doses.
 *
 * @param {Array} medicines  - Array of medicine objects
 * @param {Array} history    - Array of history entries
 * @returns {{ total: number, taken: number, pending: number, missed: number, completion: number }}
 */
export function computeDailyStats(medicines, history) {
  const today = todayKey();
  const now = nowHM();
  let total = 0;
  let taken = 0;
  let pending = 0;
  let missed = 0;

  if (!medicines || medicines.length === 0) {
    return { total: 0, taken: 0, pending: 0, missed: 0, completion: 0 };
  }

  const takenHistory = history
    ? history.filter((h) => h.date === today && h.status === "Taken")
    : [];

  for (let m = 0; m < medicines.length; m++) {
    const med = medicines[m];
    const times = med.times || [];

    for (let t = 0; t < times.length; t++) {
      const scheduledTime = times[t];
      total += 1;

      const match = takenHistory.find(
        (h) =>
          h.medicineId === med.id &&
          h.scheduledTime === scheduledTime &&
          h.date === today
      );

      if (match) {
        taken += 1;
      } else {
        const status = doseStatusFor(today, scheduledTime, [], now);
        if (status === "Pending") {
          pending += 1;
        } else if (status === "Missed") {
          missed += 1;
        }
      }
    }
  }

  const completion = total > 0 ? Math.round((taken / total) * 100) : 0;

  return { total, taken, pending, missed, completion };
}

/**
 * Returns an array of the last N date keys (YYYY-MM-DD) in chronological order
 * (oldest first, most recent last).
 *
 * @param {number} n - Number of days to include
 * @returns {Array<string>} Array of YYYY-MM-DD strings
 */
export function lastNDays(n) {
  if (!n || n <= 0) return [];

  const days = [];
  const today = new Date();

  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    days.push(`${year}-${month}-${day}`);
  }

  return days;
}