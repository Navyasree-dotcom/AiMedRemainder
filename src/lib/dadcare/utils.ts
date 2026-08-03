import type { DoseStatus } from "./types";

/** Format a Date into YYYY-MM-DD using local time. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse a YYYY-MM-DD string back into a local Date at midnight. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Today's YYYY-MM-DD. */
export function todayKey(): string {
  return toDateKey(new Date());
}

/** Current HH:MM. */
export function nowHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

/** Compare two HH:MM strings. Returns negative if a<b, 0 equal, positive if a>b. */
export function compareTime(a: string, b: string): number {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return ah * 60 + am - (bh * 60 + bm);
}

/** Format HH:MM into 12-hour like "9:00 AM". */
export function formatTime12(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Format a YYYY-MM-DD key into a friendly date string. */
export function formatDateLong(key: string): string {
  const d = fromDateKey(key);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatDateShort(key: string): string {
  const d = fromDateKey(key);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Determine the status of a dose for a given date and scheduled time.
 * - Taken: a matching history entry exists.
 * - Missed: the scheduled time has passed (with grace) and not taken.
 * - Pending: scheduled time still in the future (or today & not yet due).
 */
export function doseStatusFor(
  dateKey: string,
  scheduledTime: string,
  takenTimes: Set<string>,
  now: Date = new Date(),
): DoseStatus {
  if (takenTimes.has(scheduledTime)) return "Taken";

  const isToday = dateKey === toDateKey(now);
  if (isToday) {
    // Grace period of 15 minutes before marking missed.
    const [nh, nm] = [now.getHours(), now.getMinutes()];
    const nowMinutes = nh * 60 + nm;
    const [sh, sm] = scheduledTime.split(":").map(Number);
    const scheduledMinutes = sh * 60 + sm;
    if (nowMinutes - scheduledMinutes > 15) return "Missed";
    return "Pending";
  }
  // Past day -> missed if not taken.
  if (fromDateKey(dateKey) < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    return "Missed";
  }
  return "Pending";
}

/** Generate a reasonably unique id without external deps. */
export function uid(): string {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
  );
}

/** Validate an email with a simple but practical regex. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Clamp a number between min and max. */
export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}
