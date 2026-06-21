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
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative h-[55%] w-[55%]"
        aria-hidden="true"
      >
        <path
          d="M12 21s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 3.6C19.5 16.4 12 21 12 21Z"
          fill="currentColor"
          opacity="0.95"
        />
        <path
          d="M9 11.5h2.2V9.3h1.6v2.2H15v1.6h-2.2v2.2h-1.6v-2.2H9v-1.6Z"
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
          Dad<span className="gradient-text">Care</span>
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Smart Medicine Reminder
        </span>
      </span>
    </span>
  );
}
