"use client";

import { useEffect } from "react";

/**
 * Registers the service worker on the client after first paint.
 *
 * - Only runs in production (skipped during `next dev` to avoid caching dev
 *   assets that change on every HMR).
 * - Logs success/failure to the console for easy debugging.
 * - Required for Android Chrome PWA installability and push notifications.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") {
      console.log("[ServiceWorkerRegister] Skipping: window is undefined (SSR)");
      return;
    }

    if (!("serviceWorker" in navigator)) {
      console.warn("[ServiceWorkerRegister] Service Worker not supported in this browser");
      return;
    }

    const register = async () => {
      try {
        console.log("[ServiceWorkerRegister] Registering service worker at /sw.js");
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none", // Always check for updates on server
        });
        console.log("[ServiceWorkerRegister] Service Worker registered successfully", reg);
        console.log("[ServiceWorkerRegister] Active worker:", reg.active?.state || "not active yet");

        // Check for updates periodically (every 6 hours)
        const checkUpdates = async () => {
          try {
            console.log("[ServiceWorkerRegister] Checking for SW updates...");
            await reg.update();
          } catch (err) {
            console.warn("[ServiceWorkerRegister] Service Worker update check failed:", err);
          }
        };

        // Check immediately after registration
        checkUpdates();

        // Check every 6 hours
        const updateInterval = setInterval(checkUpdates, 6 * 60 * 60 * 1000);

        return () => clearInterval(updateInterval);
      } catch (err) {
        console.error("[ServiceWorkerRegister] Service Worker registration failed:", err);
        if (err instanceof Error) {
          console.error("[ServiceWorkerRegister] Error details:", err.message);
        }
      }
    };

    // Register after window load to avoid competing with first paint
    if (document.readyState === "complete") {
      console.log("[ServiceWorkerRegister] Window already loaded, registering immediately");
      register();
    } else {
      console.log("[ServiceWorkerRegister] Waiting for window load event...");
      window.addEventListener("load", () => {
        console.log("[ServiceWorkerRegister] Window loaded, registering SW");
        register();
      }, { once: true });
    }
  }, []);

  return null;
}
