import type { DoseStatus, HistoryEntry, Medicine } from "./types";
import { compareTime, doseStatusFor, todayKey } from "./utils";

export interface DoseLogEntry {
  id: string;
  medicineId: string;
  medicineName: string;
  dosage: string;
  type: Medicine["type"];
  date: string;
  scheduledTime: string;
  status: DoseStatus;
  timeTaken: string | null;
  createdAt: number;
}

/**
 * Build a dose log for every scheduled dose of every medicine across the given
 * list of date keys. The status of each dose is derived from the recorded
 * history (taken) and the current time (pending / missed).
 */
export function buildDoseLog(
  medicines: Medicine[],
  history: HistoryEntry[],
  dateKeys: string[],
  now: Date = new Date(),
): DoseLogEntry[] {
  // Index taken doses by `${date}|${medicineId}|${scheduledTime}` -> entry
  const takenMap = new Map<string, HistoryEntry>();
  for (const h of history) {
    if (h.status !== "Taken") continue;
    takenMap.set(`${h.date}|${h.medicineId}|${h.scheduledTime}`, h);
  }

  const rows: DoseLogEntry[] = [];
  for (const dateKey of dateKeys) {
    for (const med of medicines) {
      // Skip medicines that did not exist yet on this date.
      const medDay = new Date(med.createdAt);
      if (toDateKeyLocal(medDay) > dateKey) continue;

      for (const time of med.times) {
        const key = `${dateKey}|${med.id}|${time}`;
        const taken = takenMap.get(key);
        const takenTimes = new Set<string>();
        if (taken) takenTimes.add(taken.scheduledTime);
        const status = doseStatusFor(dateKey, time, takenTimes, now);
        rows.push({
          id: `${key}`,
          medicineId: med.id,
          medicineName: med.name,
          dosage: med.dosage,
          type: med.type,
          date: dateKey,
          scheduledTime: time,
          status,
          timeTaken: taken ? taken.timeTaken : null,
          createdAt: med.createdAt,
        });
      }
    }
  }

  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1; // newest first
    return compareTime(a.scheduledTime, b.scheduledTime);
  });

  return rows;
}

/** Local YYYY-MM-DD for a Date (avoids importing utils circularly naming). */
function toDateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Build the list of date keys from N days ago up to today (inclusive). */
export function lastNDays(n: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push(toDateKeyLocal(d));
  }
  return out;
}

export interface DailyStats {
  total: number;
  taken: number;
  pending: number;
  missed: number;
  completion: number; // 0-100
}

export function computeDailyStats(
  medicines: Medicine[],
  history: HistoryEntry[],
  now: Date = new Date(),
): DailyStats {
  const today = todayKey();
  const rows = buildDoseLog(medicines, history, [today], now);
  let taken = 0;
  let missed = 0;
  let pending = 0;
  for (const r of rows) {
    if (r.status === "Taken") taken++;
    else if (r.status === "Missed") missed++;
    else pending++;
  }
  const total = rows.length;
  const completion = total === 0 ? 0 : Math.round((taken / total) * 100);
  return { total, taken, pending, missed, completion };
}
