import React, { useState, useEffect, useCallback } from "react";
import { Smartphone, X, Download } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Button from "@/components/ui/Button";
import { canInstall, isStandalone, promptInstall as promptInstallFn } from "@/lib/pwa";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "dadcare-install-dismissed";
const DISMISS_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

function isDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

function setDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Storage full or unavailable – ignore
  }
}

const slideUpFade = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 40 },
};

/**
 * Floating PWA install prompt card. Shows at the bottom center of the
 * viewport after 3 seconds if the app is not already installed and a
 * deferred install prompt is available. Dismissed for 24 hours.
 *
 * @param {{ className?: string }} props
 */
export default function PWAInstallPrompt({ className }) {
  const [visible, setVisible] = useState(false);

  const checkEligibility = useCallback(() => {
    if (isStandalone()) return false;
    if (isDismissed()) return false;
    if (!canInstall()) return false;
    return true;
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (checkEligibility()) {
        setVisible(true);
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [checkEligibility]);

  // Also listen for the custom event that fires when a deferred prompt is captured
  useEffect(() => {
    function handleInstallAvailable() {
      if (checkEligibility()) {
        setVisible(true);
      }
    }

    window.addEventListener("dadcare-install-available", handleInstallAvailable);
    return () => window.removeEventListener("dadcare-install-available", handleInstallAvailable);
  }, [checkEligibility]);

  const handleInstall = useCallback(async () => {
    const result = await promptInstallFn();
    if (result.outcome === "accepted") {
      setVisible(false);
    }
  }, []);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    setDismissed();
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          variants={slideUpFade}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.35, ease: "easeOut" }}
          className={cn(
            "fixed bottom-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2",
            className
          )}
        >
          <div className="relative rounded-2xl border border-border bg-card p-4 shadow-lg">
            {/* Dismiss button */}
            <button
              onClick={handleDismiss}
              className="absolute right-3 top-3 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              aria-label="Dismiss install prompt"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-900/40">
                <Smartphone className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground">
                  Install DadCare App
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  Get quick access to medicine reminders right from your home screen.
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleInstall}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Install
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDismiss}
                  >
                    Not now
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}