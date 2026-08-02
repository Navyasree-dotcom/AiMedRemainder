"use client";

import { useEffect, useState } from "react";
import { Download, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "pwa-install-dismissed";

/**
 * Animated "Install App" button that appears when the browser fires the
 * `beforeinstallprompt` event (Chrome, Edge, Samsung Internet, etc.).
 *
 * Behaviour:
 * - Hidden on iOS Safari (which doesn't support beforeinstallprompt — users
 *   add to home screen via the Share menu) and when already installed
 *   (display-mode: standalone).
 * - Hidden after the user dismisses it (persisted in localStorage so it
 *   doesn't nag on every visit).
 * - Shows a success state briefly after installation completes.
 */
export function InstallButton({ className }: { className?: string }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    // Already installed (running as a PWA)?
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // iOS Safari
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    // Previously dismissed?
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      /* localStorage may be blocked */
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setShowSuccess(true);
      setDeferredPrompt(null);
      setTimeout(() => setShowSuccess(false), 4000);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "dismissed") {
        setDismissed(true);
        try {
          localStorage.setItem(DISMISS_KEY, "1");
        } catch {
          /* ignore */
        }
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  // Don't render if: installed, dismissed, or no prompt available.
  if (installed || dismissed || (!deferredPrompt && !showSuccess)) return null;

  if (showSuccess) {
    return (
      <Button
        variant="outline"
        size="sm"
        disabled
        className={cn("gap-1.5 border-emerald-500/40 text-emerald-600", className)}
      >
        <Check className="h-4 w-4" />
        Installed
      </Button>
    );
  }

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <Button
        size="sm"
        onClick={handleInstall}
        disabled={installing}
        className="gap-1.5"
      >
        <Download className="h-4 w-4 animate-bounce [animation-duration:1.5s]" />
        {installing ? "Installing…" : "Install App"}
      </Button>
      <button
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="absolute -right-2 -top-2 grid h-4 w-4 place-items-center rounded-full bg-muted-foreground text-background shadow-sm transition-colors hover:bg-foreground"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}
