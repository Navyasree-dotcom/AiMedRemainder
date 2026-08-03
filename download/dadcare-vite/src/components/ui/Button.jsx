import React from "react";
import { cn } from "@/lib/utils";

const variantStyles = {
  default:
    "bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-sm hover:from-indigo-600 hover:to-indigo-700 active:from-indigo-700 active:to-indigo-800",
  outline:
    "border border-border bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
  ghost:
    "bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground",
  destructive:
    "bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-sm hover:from-rose-600 hover:to-rose-700 active:from-rose-700 active:to-rose-800",
};

const sizeStyles = {
  default: "h-10 px-4 py-2 text-sm",
  sm: "h-8 px-3 text-xs rounded-md",
  lg: "h-12 px-6 text-base rounded-lg",
  icon: "h-10 w-10 p-0",
};

export default function Button({
  className,
  variant = "default",
  size = "default",
  disabled = false,
  onClick,
  type = "button",
  children,
  asChild = false,
  ...props
}) {
  const classes = cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
    variantStyles[variant],
    variant !== "icon" && sizeStyles[size],
    variant === "icon" && sizeStyles.icon,
    className
  );

  if (asChild) {
    return (
      <span className={classes} onClick={disabled ? undefined : onClick} role="button" tabIndex={disabled ? -1 : 0} {...props}>
        {children}
      </span>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
}