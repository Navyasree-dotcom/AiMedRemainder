"use client";

import { useState, useEffect } from "react";
import { useDadCareStore, useHydrated } from "@/lib/dadcare/store";
import type { AuthView, DashboardPage } from "@/lib/dadcare/types";
import { Landing } from "@/components/dadcare/landing/landing";
import { AuthPage } from "@/components/dadcare/auth/auth-page";
import { DashboardShell } from "@/components/dadcare/dashboard/dashboard-shell";
import { DashboardHome } from "@/components/dadcare/dashboard/dashboard-home";
import { MedicineManager } from "@/components/dadcare/dashboard/medicine-manager";
import { DailyTracker } from "@/components/dadcare/dashboard/daily-tracker";
import { HistoryPage } from "@/components/dadcare/dashboard/history-page";
import { SettingsPage } from "@/components/dadcare/dashboard/settings-page";
import { NotificationScheduler } from "@/components/dadcare/dashboard/notification-scheduler";
import { PWAInstallPrompt } from "@/components/dadcare/pwa-install-prompt";
import { BrandMark } from "@/components/dadcare/shared/brand";
import { registerServiceWorker, initInstallPrompt } from "@/lib/dadcare/pwa";
import { initAudioOnInteraction } from "@/lib/dadcare/sound";
import { isNativeApp } from "@/lib/dadcare/platform";
import { initNativeNotifications } from "@/lib/dadcare/native-notifications";

export function DadCareApp() {
  const hydrated = useHydrated();
  const currentUser = useDadCareStore((s) => s.currentUser);

  // Public (pre-login) view.
  const [pubView, setPubView] = useState<"landing" | "auth">("landing");
  const [authView, setAuthView] = useState<AuthView>("signup");

  // Dashboard active page.
  const [activePage, setActivePage] = useState<DashboardPage>("dashboard");

  const isNative = isNativeApp();

  // Initialize platform-specific services
  useEffect(() => {
    if (isNative) {
      // Native Capacitor: initialize native notifications system
      // (channels, permissions, action listeners)
      initNativeNotifications().then((ok) => {
        if (ok) {
          console.log("[DadCare] Native notification system ready");
        } else {
          console.warn("[DadCare] Native notification initialization failed");
        }
      });
    } else {
      // Web PWA: register service worker and install prompt
      registerServiceWorker();
      initInstallPrompt();
      const cleanup = initAudioOnInteraction();
      return cleanup;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle shortcut actions from manifest / deep links
  const actionParam = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("action")
    : null;

  // Sync active page from URL action param
  const effectivePage = (() => {
    if (!hydrated || !currentUser) return activePage;
    if (actionParam === "add-medicine") return "medicines" as DashboardPage;
    if (actionParam === "tracker") return "tracker" as DashboardPage;
    return activePage;
  })();

  if (!hydrated) {
    return <SplashScreen />;
  }

  if (currentUser) {
    return (
      <>
        <DashboardShell activePage={effectivePage} onPageChange={setActivePage}>
          {effectivePage === "dashboard" && (
            <DashboardHome
              onNavigate={setActivePage}
              onAddMedicine={() => setActivePage("medicines")}
            />
          )}
          {effectivePage === "medicines" && <MedicineManager />}
          {effectivePage === "tracker" && <DailyTracker />}
          {effectivePage === "history" && <HistoryPage />}
          {effectivePage === "settings" && <SettingsPage />}
        </DashboardShell>
        <NotificationScheduler />
        {/* Only show PWA install prompt in web mode, not in native app */}
        {!isNative && <PWAInstallPrompt />}
      </>
    );
  }

  if (pubView === "auth") {
    return (
      <AuthPage
        initialView={authView}
        onBack={() => setPubView("landing")}
        onAuthed={() => {
          /* currentUser will be set in the store; view switches automatically */
        }}
      />
    );
  }

  return (
    <Landing
      onGetStarted={() => {
        setAuthView("signup");
        setPubView("auth");
      }}
      onLogin={() => {
        setAuthView("login");
        setPubView("auth");
      }}
    />
  );
}

function SplashScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
      <div className="animate-pulse">
        <BrandMark className="h-16 w-16" withPulse />
      </div>
      <div className="text-center">
        <p className="text-xl font-bold">
          Dad<span className="gradient-text">Care</span>
        </p>
        <p className="text-sm text-muted-foreground">
          Smart Medicine Reminder
        </p>
      </div>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-pulse rounded-full gradient-primary" />
      </div>
      <p className="text-xs text-muted-foreground/60">Loading your health data...</p>
    </div>
  );
}