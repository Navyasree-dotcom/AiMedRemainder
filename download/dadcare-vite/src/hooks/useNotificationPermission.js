import { useSyncExternalStore } from "react";

/**
 * Returns the current `Notification.permission` value as a string,
 * or `"unsupported"` when the Notification API is absent.
 *
 * Uses `useSyncExternalStore` so the hook re-renders when the
 * permission changes (e.g. after the user grants or denies it).
 *
 * @returns {"granted" | "denied" | "default" | "unsupported"}
 */
export default function useNotificationPermission() {
  function getSnapshot() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  }

  function getServerSnapshot() {
    return "unsupported";
  }

  function subscribe(callback) {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return () => {};
    }

    // The Notification API doesn't fire an event when permission changes,
    // but browsers dispatch a "permissionchange" event on `navigator`
    // in some implementations. We also listen for the "change" event on
    // the Notification constructor itself (Chrome/Edge).
    function onPermissionChange() {
      callback();
    }

    try {
      if (typeof Notification.onpermissionchange !== "undefined") {
        Notification.onpermissionchange = onPermissionChange;
      }
    } catch {
      // Ignore assignment errors
    }

    // Fallback: some browsers fire this on `navigator`
    window.addEventListener("permissionchange", onPermissionChange);

    return () => {
      try {
        if (Notification.onpermissionchange === onPermissionChange) {
          Notification.onpermissionchange = null;
        }
      } catch {
        // Ignore
      }
      window.removeEventListener("permissionchange", onPermissionChange);
    };
  }

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}