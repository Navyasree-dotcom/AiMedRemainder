import React from "react";
import { cn } from "@/lib/utils";

const variantStyles = {
  default: "bg-indigo-500 text-white",
  secondary: "bg-muted text-muted-foreground",
  destructive: "bg-rose-500 text-white",
  outline: "border border-border bg-transparent text-foreground",
};

export default function Badge({
  className,
  variant = "default",
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}