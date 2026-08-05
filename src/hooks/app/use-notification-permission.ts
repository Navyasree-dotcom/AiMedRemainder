"use client";

import { useSyncExternalStore } from "react";
import { notificationsSupported } from "@/lib/app/reminder-scheduler";

export type PermissionState = NotificationPermission | "unsupported";

const emptySubscribe = () => () => {};

function getSnapshot(): PermissionState {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

function getServerSnapshot(): PermissionState {
  return "unsupported";
}

/**
 * Returns the current browser notification permission. Re-reads on every
 * render so it stays in sync after `requestPermission` resolves.
 */
export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
}
