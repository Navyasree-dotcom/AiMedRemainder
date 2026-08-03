"use client";

import { useEffect, useState, useCallback } from "react";
import { useAppStore } from "@/lib/app/store";
import { useMounted } from "@/hooks/app/use-mounted";
import { useNotificationPermission } from "@/hooks/app/use-notification-permission";

export type PushPermissionState = "granted" | "denied" | "default" | "unsupported";
export type SubscriptionState = "subscribed" | "unsubscribed" | "unsupported" | "pending";

export interface PushSubscriptionInfo {
  permission: PushPermissionState;
  subscriptionState: SubscriptionState;
  endpoint: string | null;
  supported: boolean;
  pushSupported: boolean;
  error: string | null;
  subscribe: () => Promise<boolean>;
  unsubscribe: () => Promise<boolean>;
  requestPermission: () => Promise<boolean>;
  sendTest: () => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Hook that manages the full push subscription lifecycle:
 * - Detects browser support
 * - Requests notification permission
 * - Creates a PushSubscription via the PushManager
 * - Sends the subscription to the backend
 * - Syncs medicine reminders to the server for server-side scheduling
 */
export function usePushSubscription(): PushSubscriptionInfo {
  const mounted = useMounted();
  const notifPermission = useNotificationPermission();

  const [subscriptionState, setSubscriptionState] =
    useState<SubscriptionState>("unsubscribed");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const medicines = useAppStore((s) => s.medicines);
  const currentUser = useAppStore((s) => s.currentUser);

  const swSupported =
    typeof window !== "undefined" && "serviceWorker" in navigator;

  const pushSupported =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  // Map the notification permission hook to our PushPermissionState type.
  const permission: PushPermissionState = notifPermission;

  // Check for an existing push subscription (async — runs after mount).
  useEffect(() => {
    if (!mounted || !pushSupported) return;

    let cancelled = false;

    (async () => {
      try {
        console.log("[usePushSubscription] Waiting for service worker to be ready...");
        const reg = await navigator.serviceWorker.ready;
        console.log("[usePushSubscription] Service Worker ready:", reg);

        console.log("[usePushSubscription] Checking for existing subscription...");
        const sub = await reg.pushManager.getSubscription();

        if (cancelled) return;

        if (sub) {
          console.log("[usePushSubscription] Found existing subscription:", sub.endpoint.slice(0, 50) + "...");
          setEndpoint(sub.endpoint);
          setSubscriptionState("subscribed");
        } else {
          console.log("[usePushSubscription] No existing subscription found");
          setEndpoint(null);
          setSubscriptionState("unsubscribed");
        }
      } catch (err) {
        console.error("[usePushSubscription] Error checking subscription:", err);
        if (!cancelled) setSubscriptionState("unsubscribed");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mounted, pushSupported]);

  // Helper: sync the current medicine schedule to the server.
  const syncReminders = useCallback(
    async (ep: string) => {
      try {
        const reminders = medicines.flatMap((m) =>
          m.times.map((time) => ({
            medicineId: m.id,
            medicineName: m.name,
            dosage: m.dosage,
            type: m.type,
            time,
            frequency: "daily",
          })),
        );

        await fetch("/api/push/reminders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: ep, reminders }),
        });
      } catch (err) {
        console.warn("[usePushSubscription] Reminder sync failed:", err);
      }
    },
    [medicines],
  );

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    const result = await Notification.requestPermission();
    return result === "granted";
  }, []);

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!pushSupported) {
      const msg = "Push not supported in this browser";
      console.error("[usePushSubscription]", msg);
      setError(msg);
      return false;
    }

    console.log("[usePushSubscription] Starting subscription process...");
    setError(null);
    const hasPermission = await requestPermission();
    console.log("[usePushSubscription] Permission granted:", hasPermission);
    if (!hasPermission) {
      const msg = "Notification permission denied by user";
      console.error("[usePushSubscription]", msg);
      setError(msg);
      return false;
    }

    setSubscriptionState("pending");

    try {
      // Step 1: Fetch VAPID public key
      console.log("[usePushSubscription] Fetching VAPID public key from /api/push/vapid-public-key...");
      const keyRes = await fetch("/api/push/vapid-public-key");
      console.log("[usePushSubscription] VAPID key response status:", keyRes.status);
      
      if (!keyRes.ok) {
        const errText = await keyRes.text();
        console.error("[usePushSubscription] Failed to fetch VAPID key. Status:", keyRes.status, "Response:", errText);
        const msg = `Failed to fetch VAPID key (${keyRes.status}). ${errText || "Server error"}`;
        setError(msg);
        setSubscriptionState("unsubscribed");
        return false;
      }

      const keyData = await keyRes.json();
      const publicKey = keyData.publicKey;
      console.log("[usePushSubscription] Got VAPID public key, length:", publicKey?.length);

      if (!publicKey) {
        const msg = "VAPID public key is empty or missing from server";
        console.error("[usePushSubscription]", msg);
        setError(msg);
        setSubscriptionState("unsubscribed");
        return false;
      }

      // Step 2: Convert VAPID key
      console.log("[usePushSubscription] Converting VAPID key with urlBase64ToUint8Array...");
      let applicationServerKey: Uint8Array;
      try {
        applicationServerKey = urlBase64ToUint8Array(publicKey);
        console.log("[usePushSubscription] VAPID key converted, length:", applicationServerKey.byteLength);
      } catch (convErr) {
        const msg = `VAPID key conversion failed: ${convErr instanceof Error ? convErr.message : String(convErr)}`;
        console.error("[usePushSubscription]", msg);
        setError(msg);
        setSubscriptionState("unsubscribed");
        return false;
      }

      // Step 3: Wait for service worker
      console.log("[usePushSubscription] Waiting for service worker to be ready...");
      const reg = await navigator.serviceWorker.ready;
      console.log("[usePushSubscription] Service Worker is ready");

      // Step 4: Subscribe to push
      console.log("[usePushSubscription] Calling PushManager.subscribe()...");
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      console.log("[usePushSubscription] PushManager.subscribe() succeeded");
      console.log("[usePushSubscription] Subscription endpoint:", sub.endpoint.slice(0, 50) + "...");
      console.log("[usePushSubscription] Subscription keys - p256dh:", sub.keys?.p256dh?.slice(0, 20) + "...");
      console.log("[usePushSubscription] Subscription keys - auth:", sub.keys?.auth?.slice(0, 20) + "...");

      // Step 5: Save to backend
      console.log("[usePushSubscription] Saving subscription to /api/push/subscribe...");
      const userId = currentUser?.id || undefined;
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys?.p256dh,
              auth: sub.keys?.auth,
            },
          },
          userId,
          userAgent: navigator.userAgent,
        }),
      });
      
      console.log("[usePushSubscription] Save response status:", saveRes.status);
      if (!saveRes.ok) {
        const errData = await saveRes.json();
        console.error("[usePushSubscription] Save failed:", errData);
        const msg = `Failed to save subscription to backend: ${errData.error || "Unknown error"}`;
        setError(msg);
        setSubscriptionState("unsubscribed");
        return false;
      }
      
      const saveResult = await saveRes.json();
      console.log("[usePushSubscription] Subscription saved successfully:", saveResult);

      setEndpoint(sub.endpoint);
      setSubscriptionState("subscribed");
      setError(null);
      console.log("[usePushSubscription] Syncing reminders...");
      await syncReminders(sub.endpoint);
      console.log("[usePushSubscription] Subscription complete!");

      return true;
    } catch (err) {
      const msg = `Subscription failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error("[usePushSubscription] Subscribe failed with error:", err);
      if (err instanceof Error) {
        console.error("[usePushSubscription] Error message:", err.message);
        console.error("[usePushSubscription] Error stack:", err.stack);
      }
      setError(msg);
      setSubscriptionState("unsubscribed");
      return false;
    }
  }, [pushSupported, requestPermission, currentUser, syncReminders]);

  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!swSupported) return false;

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();

      if (sub) {
        const ep = sub.endpoint;
        await sub.unsubscribe();

        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: ep }),
        });
      }

      setEndpoint(null);
      setSubscriptionState("unsubscribed");
      return true;
    } catch {
      return false;
    }
  }, [swSupported]);

  const sendTest = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error };
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error." };
    }
  }, [endpoint]);

  // Auto-sync reminders when medicines change (if subscribed).
  useEffect(() => {
    if (!endpoint || !mounted) return;
    void syncReminders(endpoint);
  }, [medicines, endpoint, mounted, syncReminders]);

  return {
    permission,
    subscriptionState,
    endpoint,
    error,
    supported: pushSupported,
    pushSupported,
    subscribe,
    unsubscribe,
    requestPermission,
    sendTest,
  };
}

/** Convert a base64url string to a Uint8Array (for the VAPID key). */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}
