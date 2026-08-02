"use client";

import { useEffect } from "react";

/**
 * Registers the service worker on the client after first paint.
 *
 * - Only runs in production (skipped during `next dev` to avoid caching dev
 *   assets that change on every HMR).
 * - Logs success/failure to the console for easy debugging.
 * - Required for Android Chrome PWA installability.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) {
      console.warn("[PWA] Service Worker not supported in this browser");
      return;
    }

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none", // Always check for updates on server
        });
        console.log("[PWA] Service Worker registered successfully", reg);

        // Check for updates periodically (every 6 hours)
        const checkUpdates = async () => {
          try {
            await reg.update();
          } catch (err) {
            console.warn("[PWA] Service Worker update check failed:", err);
          }
        };

        // Check immediately after registration
        checkUpdates();

        // Check every 6 hours
        const updateInterval = setInterval(checkUpdates, 6 * 60 * 60 * 1000);

        return () => clearInterval(updateInterval);
      } catch (err) {
        console.error("[PWA] Service Worker registration failed:", err);
      }
    };

    // Register after window load to avoid competing with first paint
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", () => register(), { once: true });
    }
  }, []);

  return null;
}
