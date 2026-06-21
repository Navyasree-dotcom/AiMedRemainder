"use client";

import { useSyncExternalStore } from "react";
import { notificationsSupported } from "@/lib/dadcare/notifications";
import { isNativeApp } from "@/lib/dadcare/platform";

export type PermissionState = NotificationPermission | "unsupported" | "native";

const emptySubscribe = () => () => {};

function getSnapshot(): PermissionState {
  if (isNativeApp()) return "native";
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

function getServerSnapshot(): PermissionState {
  return "unsupported";
}

/**
 * Returns the current notification permission state.
 * On native (Capacitor), returns "native" to indicate native notifications.
 */
export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
}