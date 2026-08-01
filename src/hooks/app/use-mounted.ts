"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Returns `false` on the server and during the first client render, then `true`
 * afterwards. Uses useSyncExternalStore so it does not trigger the
 * "set-state-in-effect" lint rule.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
