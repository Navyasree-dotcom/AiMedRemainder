import React from "react";
import { cn } from "@/lib/utils";

/**
 * Inline SVG heart+pill logo with indigo gradient background.
 *
 * @param {{ className?: string, withPulse?: boolean }} props
 */
export function BrandMark({ className, withPulse = false }) {
  const svg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      className={cn("shrink-0", className)}
      aria-label="DadCare logo"
    >
      <defs>
        <linearGradient id="brand-gradient" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>

      {/* Rounded rectangle background */}
      <rect width="40" height="40" rx="10" fill="url(#brand-gradient)" />

      {/* White heart shape */}
      <path
        d="M20 30s-9.5-6.5-9.5-12.5c0-2.8 2.2-5 5-5 1.7 0 3.2.8 4.5 2.2 1.3-1.4 2.8-2.2 4.5-2.2 2.8 0 5 2.2 5 5C29.5 23.5 20 30 20 30z"
        fill="white"
        opacity="0.95"
      />

      {/* Small pill overlay in bottom-right area */}
      <rect
        x="23"
        y="22"
        width="10"
        height="5"
        rx="2.5"
        fill="#6366f1"
        transform="rotate(-30 28 24.5)"
      />
      <rect
        x="23"
        y="22"
        width="5"
        height="5"
        rx="2.5"
        fill="white"
        opacity="0.4"
        transform="rotate(-30 28 24.5)"
      />
    </svg>
  );

  if (withPulse) {
    return (
      <div className="animate-pulse inline-flex">
        {svg}
      </div>
    );
  }

  return svg;
}

/**
 * "DadCare" wordmark with gradient on "Care".
 *
 * @param {{ className?: string }} props
 */
export function BrandWordmark({ className }) {
  return (
    <span
      className={cn("font-bold text-xl select-none", className)}
    >
      <span className="text-foreground">Dad</span>
      <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-violet-500">
        Care
      </span>
    </span>
  );
}