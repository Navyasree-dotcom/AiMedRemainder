"use client";

import {
  Pill,
  Syringe,
  Tablets,
  Droplets,
  CircleCheck,
  Clock,
  CircleX,
  type LucideIcon,
} from "lucide-react";
import type { DoseStatus, MedicineType } from "@/lib/dadcare/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<MedicineType, LucideIcon> = {
  Tablet: Tablets,
  Syrup: Droplets,
  Capsule: Pill,
  Injection: Syringe,
};

export function MedicineTypeIcon({
  type,
  className,
}: {
  type: MedicineType;
  className?: string;
}) {
  const Icon = TYPE_ICON[type] ?? Pill;
  return <Icon className={className} aria-hidden="true" />;
}

export const STATUS_META: Record<
  DoseStatus,
  { label: string; icon: LucideIcon; className: string; dot: string }
> = {
  Taken: {
    label: "Taken",
    icon: CircleCheck,
    className:
      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-500",
  },
  Pending: {
    label: "Pending",
    icon: Clock,
    className:
      "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    dot: "bg-amber-500",
  },
  Missed: {
    label: "Missed",
    icon: CircleX,
    className:
      "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    dot: "bg-rose-500",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: DoseStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-0.5 font-medium",
        meta.className,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </Badge>
  );
}
