"use client";

import { useEffect } from "react";

/**
 * Registers the service worker on the client after first paint.
 *
 * - Registers in BOTH development and production so that notification features
 *   (which require navigator.serviceWorker.ready) work during testing.
 * - Forces the new SW to activate immediately (skipWaiting) so SW updates
 *   take effect without needing to close all tabs.
 * - Logs registration success/failure for debugging.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          console.log("[PWA] Service Worker registered:", reg.scope);

          // Check for updates every 10 minutes.
          setInterval(() => reg.update().catch(() => {}), 10 * 60 * 1000);

          // When a new SW takes control, reload once so the page uses the new SW.
          let refreshing = false;
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (refreshing) return;
            refreshing = true;
            console.log("[PWA] Controller changed — reloading to use new SW");
            window.location.reload();
          });
        })
        .catch((err) => {
          console.warn("[PWA] Service worker registration failed:", err);
        });
    };

    // Register after window load so it doesn't compete with first paint.
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
