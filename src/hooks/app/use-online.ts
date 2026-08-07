"use client";

import { useSyncExternalStore } from "react";

/**
 * Subscribe to the browser's online/offline events so React re-renders when
 * connectivity changes. Returns a cleanup that removes both listeners.
 */
function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getSnapshot(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

function getServerSnapshot(): boolean {
  // Assume online during SSR; the client corrects after hydration.
  return true;
}

/**
 * Returns `true` when the browser reports an active network connection.
 * Automatically re-renders when the browser fires `online`/`offline` events.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
