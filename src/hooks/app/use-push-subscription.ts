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
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();

        if (cancelled) return;

        if (sub) {
          setEndpoint(sub.endpoint);
          setSubscriptionState("subscribed");
        } else {
          setEndpoint(null);
          setSubscriptionState("unsubscribed");
        }
      } catch {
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
    if (!pushSupported) return false;

    const hasPermission = await requestPermission();
    if (!hasPermission) return false;

    setSubscriptionState("pending");

    try {
      const keyRes = await fetch("/api/push/vapid-public-key");
      if (!keyRes.ok) {
        setSubscriptionState("unsubscribed");
        return false;
      }
      const { publicKey } = await keyRes.json();
      const applicationServerKey = urlBase64ToUint8Array(publicKey);

      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });

      const userId = currentUser?.id || undefined;
      await fetch("/api/push/subscribe", {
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

      setEndpoint(sub.endpoint);
      setSubscriptionState("subscribed");
      await syncReminders(sub.endpoint);

      return true;
    } catch (err) {
      console.error("[usePushSubscription] Subscribe failed:", err);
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
