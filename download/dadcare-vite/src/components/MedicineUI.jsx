import React from "react";
import { CheckCircle, Clock, XCircle, Pill, Droplets, Syringe, Tablet as TabletIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const statusConfig = {
  Taken: {
    label: "Taken",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
    Icon: CheckCircle,
  },
  Pending: {
    label: "Pending",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
    Icon: Clock,
  },
  Missed: {
    label: "Missed",
    className: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400",
    Icon: XCircle,
  },
};

/**
 * Small pill-shaped status badge for medicine doses.
 *
 * @param {{ status: "Taken" | "Pending" | "Missed", className?: string }} props
 */
export function StatusBadge({ status, className }) {
  const config = statusConfig[status] || statusConfig.Pending;
  const { label, className: variantClass, Icon } = config;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
        variantClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

const typeConfig = {
  Tablet: {
    Icon: Pill,
    className: "text-blue-500",
  },
  Syrup: {
    Icon: Droplets,
    className: "text-amber-500",
  },
  Capsule: {
    Icon: TabletIcon,
    className: "text-violet-500",
  },
  Injection: {
    Icon: Syringe,
    className: "text-rose-500",
  },
};

/**
 * Icon representing a medicine type.
 *
 * @param {{ type: "Tablet" | "Syrup" | "Capsule" | "Injection", className?: string, size?: number }} props
 */
export function MedicineTypeIcon({ type, className, size = 18 }) {
  const config = typeConfig[type] || typeConfig.Tablet;
  const { Icon } = config;

  return (
    <Icon
      className={cn(config.className, className)}
      size={size}
      strokeWidth={2}
    />
  );
}