"use client";

import { forwardRef, useId, useState, type MouseEvent } from "react";
import { Plus, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { usePrefersReducedMotion } from "@/hooks/app/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

interface FloatingAIButtonProps {
  open: boolean;
  onToggle: () => void;
  unreadCount?: number;
}

/**
 * Premium floating AI Assistant button — a clean "+" (plus) icon.
 *
 * Visual identity:
 * - Perfect circle, blue gradient background (#2563EB → #3B82F6), white "+"
 * - A minimal plus icon — modern SaaS style (clean and professional)
 * - Morphs: "+" rotates 135° into "×" when the chat opens
 *
 * Animations (all GPU-accelerated transform/opacity):
 * - Idle: subtle 3px float + breathing glow ring (pauses when open)
 * - Hover/focus: scale 110%, lift 5px, brighter glow, soft ring
 * - Click: press-down + ripple from click point
 * - Badge: gentle pulse when there are unread assistant messages
 *
 * Accessibility:
 * - Keyboard accessible (native <button>, focusable, Enter/Space)
 * - Tooltip appears on hover AND keyboard focus ("Ask AI Assistant")
 * - aria-label and aria-expanded reflect state
 * - Respects prefers-reduced-motion (decorative animations disabled)
 */
export const FloatingAIButton = forwardRef<HTMLButtonElement, FloatingAIButtonProps>(
  function FloatingAIButton({ open, onToggle, unreadCount = 0 }, ref) {
    const tooltipId = useId();
    const reducedMotion = usePrefersReducedMotion();
    const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
    const [isPressed, setIsPressed] = useState(false);

    function handleClick(e: MouseEvent<HTMLButtonElement>) {
      // Spawn a ripple at the click point (relative to the button).
      if (!reducedMotion) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const id = Date.now();
        setRipples((prev) => [...prev, { id, x, y }]);
        setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 600);
      }
      onToggle();
    }

    const showBadge = !open && unreadCount > 0;

    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              ref={ref}
              type="button"
              onClick={handleClick}
              onMouseDown={() => setIsPressed(true)}
              onMouseUp={() => setIsPressed(false)}
              onMouseLeave={() => setIsPressed(false)}
              aria-label={open ? "Close AI Assistant" : "Ask AI Assistant"}
              aria-expanded={open}
              aria-describedby={tooltipId}
              className={cn(
                "group relative grid h-14 w-14 place-items-center rounded-full",
                "gradient-primary text-white shadow-glow",
                "transition-all duration-300 ease-out will-change-transform",
                "hover:scale-110 hover:-translate-y-1.5 focus-visible:scale-110 focus-visible:-translate-y-1.5",
                "hover:brightness-110 focus-visible:brightness-110",
                "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40",
                !open && !reducedMotion && "fab-float",
                isPressed && !reducedMotion && "scale-95 translate-y-0",
              )}
            >
              {/* Breathing glow ring (idle, pauses when open) */}
              {!open && !reducedMotion && (
                <span
                  className="fab-glow-ring pointer-events-none absolute inset-0 rounded-full bg-primary/40 blur-md"
                  aria-hidden="true"
                />
              )}

              {/* Hover glow ring (soft expanding ring on hover/focus) */}
              <span
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-full border-2 border-white/40 transition-opacity duration-300",
                  open ? "opacity-0" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
                )}
                aria-hidden="true"
              />

              {/* Click ripples */}
              {!reducedMotion &&
                ripples.map((r) => (
                  <span
                    key={r.id}
                    className="fab-ripple pointer-events-none absolute h-3 w-3 rounded-full bg-white/60"
                    style={{ left: r.x - 6, top: r.y - 6 }}
                    aria-hidden="true"
                  />
                ))}

              {/* Icon: "+" rotates 135° into "×" when open.
                  Both icons share the same SVG weight so the morph is seamless. */}
              <span className="relative grid place-items-center">
                <Plus
                  className={cn(
                    "h-7 w-7 transition-transform duration-300 ease-out",
                    open ? "rotate-[135deg]" : "rotate-0",
                  )}
                  strokeWidth={2.5}
                />
              </span>

              {/* Notification badge */}
              {showBadge && (
                <span
                  className={cn(
                    "absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-background",
                    !reducedMotion && "fab-badge-pulse",
                  )}
                  aria-label={`${unreadCount} unread message${unreadCount === 1 ? "" : "s"}`}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent id={tooltipId} side="left" sideOffset={12}>
            {open ? "Close AI Assistant" : "Ask AI Assistant"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  },
);
