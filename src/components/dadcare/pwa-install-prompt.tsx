"use client";

import { useState, useEffect } from "react";
import { Download, X, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isInstalled, isStandalone } from "@/lib/dadcare/pwa";
import { isNativeApp } from "@/lib/dadcare/platform";

export function PWAInstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Never show in native Capacitor mode
  if (typeof window !== "undefined" && isNativeApp()) return null;

  const isAppInstalled = typeof window !== "undefined" && (isInstalled() || isStandalone());
  const canShow = typeof window !== "undefined" && !isAppInstalled;

  // Check if installable via custom event listeners (callback-based setState)
  useEffect(() => {
    if (!canShow) return;

    // Check if previously dismissed (don't show again for 24h)
    const dismissedAt = localStorage.getItem("dadcare-install-dismissed");
    if (dismissedAt) {
      const elapsed = Date.now() - Number(dismissedAt);
      if (elapsed < 24 * 60 * 60 * 1000) {
        setDismissed(true);
        return;
      }
    }

    // Show after 3 seconds if installable
    const timer = setTimeout(() => {
      if (window.matchMedia("(display-mode: standalone)").matches) return;
      setShowPrompt(true);
    }, 3000);

    const handleAvailable = () => {
      if (!dismissed) setShowPrompt(true);
    };
    const handleInstalledEvent = () => {
      setShowPrompt(false);
    };

    window.addEventListener("dadcare-install-available", handleAvailable);
    window.addEventListener("dadcare-installed", handleInstalledEvent);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("dadcare-install-available", handleAvailable);
      window.removeEventListener("dadcare-installed", handleInstalledEvent);
    };
  }, [canShow, dismissed]);

  async function handleInstall() {
    // Dynamic import to avoid bundling issues
    const { promptInstall } = await import("@/lib/dadcare/pwa");
    const accepted = await promptInstall();
    if (accepted) {
      setShowPrompt(false);
    }
  }

  function handleDismiss() {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem("dadcare-install-dismissed", String(Date.now()));
  }

  if (!showPrompt || isAppInstalled) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md animate-in slide-in-from-bottom-4 fade-in duration-300">
      <Card className="border-primary/20 bg-card p-4 shadow-glow">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold">Install DadCare App</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Install DadCare on your device for the best experience with background reminders and offline support.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" onClick={handleInstall} className="h-8 gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" />
                Install App
              </Button>
              <Button size="sm" variant="ghost" onClick={handleDismiss} className="h-8 text-xs text-muted-foreground">
                Not now
              </Button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </Card>
    </div>
  );
}