import { useState, useEffect } from "react";

/**
 * Returns `true` once the component has mounted on the client.
 * Useful for avoiding hydration mismatches with values that differ
 * between server and client (e.g. `localStorage`, `window`).
 *
 * @returns {boolean}
 */
export default function useMounted() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
}