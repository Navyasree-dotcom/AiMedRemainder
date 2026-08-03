"use client";

import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  withPulse = false,
}: {
  className?: string;
  withPulse?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center rounded-2xl gradient-primary text-white shadow-glow",
        className,
      )}
    >
      {withPulse && (
        <span className="absolute inset-0 rounded-2xl bg-primary/40 animate-ping opacity-30" />
      )}
      {/* Logo: medical cross combined with an AI spark / circuit node */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative h-[58%] w-[58%]"
        aria-hidden="true"
      >
        {/* Medical cross */}
        <path
          d="M10 3.5h4v3.2h3.2v4H14v3.2h-4v-3.2H6.8v-4H10V3.5Z"
          fill="currentColor"
          opacity="0.96"
        />
        {/* AI spark / circuit nodes around the cross */}
        <path
          d="M19.4 6.2l.9-.5M4.6 6.2l-.9-.5M19.4 17.8l.9.5M4.6 17.8l-.9.5"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Sparkle suggesting AI intelligence */}
        <path
          d="M18.6 4.2c.18.55.5.87 1.05 1.05-.55.18-.87.5-1.05 1.05-.18-.55-.5-.87-1.05-1.05.55-.18.87-.5 1.05-1.05Z"
          fill="#fff"
        />
      </svg>
    </span>
  );
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark className="h-9 w-9" />
      <span className="flex flex-col leading-none">
        <span className="text-lg font-bold tracking-tight">
          AI Medicine{" "}
          <span className="gradient-text">Reminder</span>
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Smart Medication Reminders
        </span>
      </span>
    </span>
  );
}
