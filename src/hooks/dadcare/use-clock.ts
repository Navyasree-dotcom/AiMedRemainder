"use client";

import { useSyncExternalStore } from "react";

export interface ClockValue {
  date: Date;
  dateStr: string;
  timeStr: string;
}

// Module-level external clock store (avoids setState-in-effect).
let currentTime: number | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function startTimer() {
  if (timer !== null || typeof window === "undefined") return;
  currentTime = Date.now();
  timer = setInterval(() => {
    currentTime = Date.now();
    listeners.forEach((l) => l());
  }, 1000);
}

function stopTimerIfEmpty() {
  if (listeners.size === 0 && timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function subscribe(callback: () => void): () => void {
  startTimer();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
    stopTimerIfEmpty();
  };
}

function getSnapshot(): number | null {
  return currentTime;
}

function getServerSnapshot(): number | null {
  return null;
}

/**
 * A ticking clock that updates every second. Returns null on the server and
 * during the first client render to avoid hydration mismatches.
 */
export function useClock(): ClockValue | null {
  const ms = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (ms == null) return null;

  const date = new Date(ms);
  return {
    date,
    dateStr: date.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    timeStr: date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }),
  };
}
