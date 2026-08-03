"use client";

import { useState } from "react";
import { useAppStore, useHydrated } from "@/lib/app/store";
import type { AuthView, DashboardPage } from "@/lib/app/types";
import { Landing } from "@/components/app/landing/landing";
import { AuthPage } from "@/components/app/auth/auth-page";
import { DashboardShell } from "@/components/app/dashboard/dashboard-shell";
import { DashboardHome } from "@/components/app/dashboard/dashboard-home";
import { MedicineManager } from "@/components/app/dashboard/medicine-manager";
import { DailyTracker } from "@/components/app/dashboard/daily-tracker";
import { HistoryPage } from "@/components/app/dashboard/history-page";
import { FloatingAIAssistant } from "@/components/app/dashboard/floating-ai-assistant";
import { SettingsPage } from "@/components/app/dashboard/settings-page";
import { NotificationScheduler } from "@/components/app/dashboard/notification-scheduler";
import { BrandMark } from "@/components/app/shared/brand";

export function AppRoot() {
  const hydrated = useHydrated();
  const currentUser = useAppStore((s) => s.currentUser);

  // Public (pre-login) view.
  const [pubView, setPubView] = useState<"landing" | "auth">("landing");
  const [authView, setAuthView] = useState<AuthView>("signup");

  // Dashboard active page.
  const [activePage, setActivePage] = useState<DashboardPage>("dashboard");

  if (!hydrated) {
    return <SplashScreen />;
  }

  if (currentUser) {
    return (
      <>
        <DashboardShell activePage={activePage} onPageChange={setActivePage}>
          {activePage === "dashboard" && (
            <DashboardHome
              onNavigate={setActivePage}
              onAddMedicine={() => setActivePage("medicines")}
            />
          )}
          {activePage === "medicines" && <MedicineManager />}
          {activePage === "tracker" && <DailyTracker />}
          {activePage === "history" && <HistoryPage />}
          {activePage === "settings" && <SettingsPage />}
        </DashboardShell>
        <NotificationScheduler />
        {/* Floating AI button — available on every page */}
        <FloatingAIAssistant />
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
          AI Medicine <span className="gradient-text">Reminder</span>
        </p>
        <p className="text-sm text-muted-foreground">
          Smart Medication Reminders
        </p>
      </div>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-pulse rounded-full gradient-primary" />
      </div>
    </div>
  );
}
