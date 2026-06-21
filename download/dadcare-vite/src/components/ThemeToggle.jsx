import React from "react";
import { Sun, Moon } from "lucide-react";
import Button from "@/components/ui/Button";
import { useTheme } from "@/components/ThemeProvider";

/**
 * A button that toggles between light and dark themes.
 * Shows a Sun icon in dark mode, Moon icon in light mode.
 *
 * @param {{ className?: string }} props
 */
export default function ThemeToggle({ className }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={className}
    >
      {isDark ? (
        <Sun className="h-5 w-5" />
      ) : (
        <Moon className="h-5 w-5" />
      )}
    </Button>
  );
}