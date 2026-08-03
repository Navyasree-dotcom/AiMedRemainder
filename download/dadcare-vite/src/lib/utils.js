import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO } from "date-fns";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayKey() {
  return toDateKey(new Date());
}

export function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function compareTime(a, b) {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return ah * 60 + am - (bh * 60 + bm);
}

export function formatTime12(hm) {
  const [h, m] = hm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatDateLong(key) {
  try {
    return format(parseISO(key), "EEEE, MMMM d, yyyy");
  } catch {
    return key;
  }
}

export function formatDateShort(key) {
  try {
    return format(parseISO(key), "MMM d, yyyy");
  } catch {
    return key;
  }
}

export function doseStatusFor(dateKey, scheduledTime, takenTimes, now = new Date()) {
  if (takenTimes.has(scheduledTime)) return "Taken";
  const isToday = dateKey === toDateKey(now);
  if (isToday) {
    const [nh, nm] = [now.getHours(), now.getMinutes()];
    const nowMinutes = nh * 60 + nm;
    const [sh, sm] = scheduledTime.split(":").map(Number);
    const scheduledMinutes = sh * 60 + sm;
    if (nowMinutes - scheduledMinutes > 15) return "Missed";
    return "Pending";
  }
  if (fromDateKey(dateKey) < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    return "Missed";
  }
  return "Pending";
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function timeToMinutes(hm) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}