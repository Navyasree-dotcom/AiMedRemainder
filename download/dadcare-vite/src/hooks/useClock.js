import { useState, useEffect } from "react";
import { format } from "date-fns";

/**
 * Returns the current wall-clock time as formatted strings, updating
 * every second.
 *
 * @returns {{ timeStr: string, dateStr: string } | null}
 *   - `timeStr`  e.g. "2:30 PM"
 *   - `dateStr`  e.g. "Friday, June 20, 2025"
 *   Returns `null` on the server / before first mount tick.
 */
export default function useClock() {
  const [now, setNow] = useState(() => new Date());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(id);
  }, []);

  if (!mounted) return null;

  const timeStr = format(now, "h:mm a");
  const dateStr = format(now, "EEEE, MMMM d, yyyy");

  return { timeStr, dateStr };
}