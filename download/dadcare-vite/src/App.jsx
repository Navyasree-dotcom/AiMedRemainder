import { useState, useEffect } from "react";
import { useDadCareStore, useHydrated } from "@/lib/store";
import { registerServiceWorker, initInstallPrompt } from "@/lib/pwa";
import { initAudioOnInteraction } from "@/lib/sound";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { BrandMark } from "@/components/Brand";
import Landing from "@/components/Landing";
import AuthPage from "@/components/AuthPage";
import DashboardShell from "@/components/DashboardShell";
import DashboardHome from "@/components/DashboardHome";
import MedicineManager from "@/components/MedicineManager";
import DailyTracker from "@/components/DailyTracker";
import HistoryPage from "@/components/HistoryPage";
import SettingsPage from "@/components/SettingsPage";
import NotificationScheduler from "@/components/NotificationScheduler";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";

function DadCareApp() {
  const hydrated = useHydrated();
  const currentUser = useDadCareStore((s) => s.currentUser);

  const [pubView, setPubView] = useState("landing");
  const [authView, setAuthView] = useState("signup");
  const [activePage, setActivePage] = useState("dashboard");

  // PWA initialization
  useEffect(() => {
    registerServiceWorker();
    initInstallPrompt();
    const cleanup = initAudioOnInteraction();
    return cleanup;
  }, []);

  // Handle shortcut actions from URL params
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (hydrated && currentUser) {
      if (action === "add-medicine") setActivePage("medicines");
      if (action === "tracker") setActivePage("tracker");
    }
  }, [hydrated, currentUser]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
        <div className="animate-pulse">
          <BrandMark className="h-16 w-16" withPulse />
        </div>
        <div className="text-center">
          <p className="text-xl font-bold">
            Dad<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-violet-500">Care</span>
          </p>
          <p className="text-sm text-muted-foreground">Smart Medicine Reminder</p>
        </div>
        <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
        </div>
        <p className="text-xs text-muted-foreground/60">Loading your health data...</p>
      </div>
    );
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
        <PWAInstallPrompt />
      </>
    );
  }

  if (pubView === "auth") {
    return (
      <AuthPage
        initialView={authView}
        onBack={() => setPubView("landing")}
        onAuthed={() => {}}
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

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <DadCareApp />
      </ToastProvider>
    </ThemeProvider>
  );
}