import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import {
  LogOut,
  Bell,
  Volume2,
  VolumeX,
  Download,
  Upload,
  Trash2,
  Wifi,
  WifiOff,
  Smartphone,
  Monitor,
  ShieldCheck,
  ShieldX,
  Activity,
  Info,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  notificationsSupported,
  requestPermission,
  getPermission,
} from "@/lib/notifications";
import { canInstall, isInstalled, isStandalone, promptInstall, getSWRegistration } from "@/lib/pwa";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Switch from "@/components/ui/Switch";
import Avatar from "@/components/ui/Avatar";
import AlertDialog from "@/components/ui/AlertDialog";
import { useToast } from "@/components/ui/Toast";
import useMounted from "@/hooks/useMounted";
import ThemeToggle from "@/components/ThemeToggle";

function StatusPill({ icon: Icon, label, active, activeColor = "text-emerald-600 dark:text-emerald-400", inactiveColor = "text-muted-foreground" }) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border",
        active
          ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800/50 dark:bg-emerald-950/30"
          : "border-border bg-muted/50"
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", active ? activeColor : inactiveColor)} />
      <span className={active ? activeColor : inactiveColor}>{label}</span>
    </div>
  );
}

function SectionCard({ title, children, className }) {
  return (
    <Card className={cn("p-4", className)}>
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        {title}
      </h2>
      {children}
    </Card>
  );
}

export default function SettingsPage() {
  const mounted = useMounted();
  const hydrated = useHydrated();
  const { toast } = useToast();

  const currentUser = useDadCareStore((s) => s.currentUser);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const users = useDadCareStore((s) => s.users);
  const settings = useDadCareStore((s) => s.settings);
  const logout = useDadCareStore((s) => s.logout);
  const setNotificationsEnabled = useDadCareStore((s) => s.setNotificationsEnabled);
  const setSoundEnabled = useDadCareStore((s) => s.setSoundEnabled);
  const exportData = useDadCareStore((s) => s.exportData);
  const importData = useDadCareStore((s) => s.importData);
  const deleteAllMedicines = useDadCareStore((s) => s.deleteAllMedicines);
  const seedDemoData = useDadCareStore((s) => s.seedDemoData);

  const fileInputRef = useRef(null);
  const [notifPermission, setNotifPermission] = useState("default");
  const [isOnline, setIsOnline] = useState(true);
  const [swActive, setSwActive] = useState(false);
  const [showInstallAvailable, setShowInstallAvailable] = useState(false);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);

  // Poll notification permission
  const refreshPermission = useCallback(() => {
    setNotifPermission(getPermission());
  }, []);

  useEffect(() => {
    refreshPermission();
  }, [refreshPermission]);

  useEffect(() => {
    if (!mounted) return;

    setIsOnline(navigator.onLine);

    function handleOnline() {
      setIsOnline(true);
    }
    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;

    const checkSW = () => {
      const reg = getSWRegistration();
      setSwActive(Boolean(reg && reg.active));
    };

    checkSW();

    // Re-check after a short delay in case SW is still activating
    const timer = setTimeout(checkSW, 2000);
    return () => clearTimeout(timer);
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;

    function handleInstallAvailable() {
      setShowInstallAvailable(true);
    }

    window.addEventListener("dadcare-install-available", handleInstallAvailable);

    // Check immediately
    setShowInstallAvailable(canInstall());

    return () => {
      window.removeEventListener("dadcare-install-available", handleInstallAvailable);
    };
  }, [mounted]);

  const handleToggleNotifications = useCallback(async () => {
    if (!notificationsSupported()) {
      toast({
        title: "Not Supported",
        description: "Notifications are not supported in this browser.",
        variant: "destructive",
      });
      return;
    }

    const currentPerm = getPermission();

    if (currentPerm === "granted") {
      // Disable notifications
      setNotificationsEnabled(false);
      toast({
        title: "Notifications Disabled",
        description: "You won't receive push notifications.",
      });
      return;
    }

    if (currentPerm === "denied") {
      toast({
        title: "Permission Denied",
        description:
          "Notification permission was previously denied. Please enable it in your browser settings.",
        variant: "destructive",
      });
      return;
    }

    // Request permission
    const result = await requestPermission();
    refreshPermission();

    if (result === "granted") {
      setNotificationsEnabled(true);
      toast({
        title: "Notifications Enabled",
        description: "You'll receive medicine reminders!",
      });
    } else if (result === "denied") {
      setNotificationsEnabled(false);
      toast({
        title: "Permission Denied",
        description: "Notifications were denied. You can enable them in browser settings.",
        variant: "destructive",
      });
    }
  }, [refreshPermission, setNotificationsEnabled, toast]);

  const handleToggleSound = useCallback(() => {
    const newVal = !settings.soundEnabled;
    setSoundEnabled(newVal);
    toast({
      title: newVal ? "Sound Enabled" : "Sound Disabled",
      description: newVal
        ? "Notification sounds are on."
        : "Notification sounds are muted.",
    });
  }, [settings.soundEnabled, setSoundEnabled, toast]);

  const handleInstall = useCallback(async () => {
    const result = await promptInstall();
    if (result.outcome === "accepted") {
      toast({
        title: "Installing...",
        description: "The app is being installed to your device.",
      });
      setShowInstallAvailable(false);
    } else if (result.outcome === "dismissed") {
      toast({
        title: "Install Cancelled",
        description: "You can install the app later from the settings.",
      });
    }
  }, [toast]);

  const handleExport = useCallback(() => {
    try {
      const json = exportData();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dadcare-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Data Exported",
        description: "Your data has been downloaded as a JSON file.",
      });
    } catch (e) {
      toast({
        title: "Export Failed",
        description: "Could not export data: " + e.message,
        variant: "destructive",
      });
    }
  }, [exportData, toast]);

  const handleImport = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const json = event.target.result;
        const result = importData(json);

        if (result.ok) {
          toast({
            title: "Data Imported",
            description: "Your data has been restored successfully.",
          });
        } else {
          toast({
            title: "Import Failed",
            description: result.error,
            variant: "destructive",
          });
        }
      };

      reader.onerror = () => {
        toast({
          title: "Import Failed",
          description: "Could not read the file.",
          variant: "destructive",
        });
      };

      reader.readAsText(file);

      // Reset the input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [importData, toast]
  );

  const handleLoadDemo = useCallback(() => {
    seedDemoData();
    toast({
      title: "Demo Data Loaded",
      description: "Sample medicines have been added.",
    });
  }, [seedDemoData, toast]);

  const confirmDeleteAll = useCallback(() => {
    deleteAllMedicines();
    setDeleteAllOpen(false);
    toast({
      title: "All Data Deleted",
      description: "All medicines and dose history have been removed.",
      variant: "destructive",
    });
  }, [deleteAllMedicines, toast]);

  const handleLogout = useCallback(() => {
    logout();
    toast({
      title: "Logged Out",
      description: "You have been signed out.",
    });
  }, [logout, toast]);

  if (!hydrated || !mounted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      </div>

      {/* 1. Account Section */}
      <SectionCard title="Account">
        <div className="flex items-center gap-4">
          <Avatar
            className="h-12 w-12"
            fallback={currentUser?.name || ""}
          />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">
              {currentUser?.name || "Unknown User"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {currentUser?.email || "No email"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="text-rose-500 border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </Button>
        </div>
      </SectionCard>

      {/* 2. Notifications & Sound Section */}
      <SectionCard title="Notifications & Sound">
        <div className="flex flex-col gap-4">
          {/* Push Notifications Toggle */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="rounded-lg bg-muted p-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">Push Notifications</p>
                <p className="text-xs text-muted-foreground">
                  Get reminders for your medicines
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {notifPermission === "granted" && (
                <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 border-0">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Granted
                </Badge>
              )}
              {notifPermission === "denied" && (
                <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border-0">
                  <ShieldX className="h-3 w-3 mr-1" />
                  Denied
                </Badge>
              )}
              <Switch
                checked={settings.notificationsEnabled && notifPermission === "granted"}
                onCheckedChange={handleToggleNotifications}
                disabled={!notificationsSupported()}
              />
            </div>
          </div>

          {/* Sound Toggle */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="rounded-lg bg-muted p-2">
                {settings.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">Notification Sound</p>
                <p className="text-xs text-muted-foreground">
                  Play a sound with reminders
                </p>
              </div>
            </div>
            <Switch
              checked={settings.soundEnabled}
              onCheckedChange={handleToggleSound}
            />
          </div>

          {/* Info Box */}
          <div className="flex items-start gap-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/50 p-3">
            <Info className="h-4 w-4 text-indigo-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                Reminder Escalation
              </p>
              <p className="text-xs text-indigo-600/80 dark:text-indigo-400/80 mt-0.5">
                When a dose is missed, DadCare will remind you after 15 minutes,
                then again after 30 minutes. Urgent reminders will play a
                different sound and require your attention.
              </p>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 3. App & PWA Section */}
      <SectionCard title="App & PWA">
        <div className="flex flex-col gap-4">
          {/* Install Button */}
          {showInstallAvailable && !isInstalled() && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <Button onClick={handleInstall} className="w-full">
                <Download className="h-4 w-4" />
                Install DadCare App
              </Button>
            </motion.div>
          )}

          {isInstalled() && (
            <div className="flex items-center justify-center gap-2 py-1">
              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 border-0 py-1 px-3">
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                App Installed
              </Badge>
            </div>
          )}

          {/* Status Pills */}
          <div className="flex flex-wrap gap-2">
            <StatusPill
              icon={isOnline ? Wifi : WifiOff}
              label={isOnline ? "Online" : "Offline"}
              active={isOnline}
              activeColor="text-emerald-600 dark:text-emerald-400"
            />
            <StatusPill
              icon={isStandalone() ? Smartphone : Monitor}
              label={isStandalone() ? "App" : "Browser"}
              active={isStandalone()}
              activeColor="text-indigo-600 dark:text-indigo-400"
            />
            <StatusPill
              icon={notifPermission === "granted" ? ShieldCheck : ShieldX}
              label={notifPermission === "granted" ? "Notifications Enabled" : "Notifications Blocked"}
              active={notifPermission === "granted"}
              activeColor="text-emerald-600 dark:text-emerald-400"
            />
            <StatusPill
              icon={Activity}
              label={swActive ? "SW Active" : "SW Inactive"}
              active={swActive}
              activeColor="text-emerald-600 dark:text-emerald-400"
            />
          </div>
        </div>
      </SectionCard>

      {/* 4. Appearance Section */}
      <SectionCard title="Appearance">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <p className="text-sm font-medium">Dark Mode</p>
          </div>
          <ThemeToggle />
        </div>
      </SectionCard>

      {/* 5. Data Management Section */}
      <SectionCard title="Data Management">
        <div className="flex flex-col gap-3">
          {/* Export */}
          <Button variant="outline" onClick={handleExport} className="w-full justify-start">
            <Download className="h-4 w-4 mr-2" />
            Export Data
          </Button>

          {/* Import */}
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full justify-start"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import Data
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImport}
          />

          {/* Demo Data */}
          <Button
            variant="outline"
            onClick={handleLoadDemo}
            disabled={medicines.length > 0}
            className="w-full justify-start"
          >
            <Sparkles className="h-4 w-4 mr-2" />
            Load Demo Data
          </Button>

          {/* Delete All */}
          <Button
            variant="destructive"
            onClick={() => setDeleteAllOpen(true)}
            className="w-full justify-start"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete All Medicines
          </Button>

          {/* Stats */}
          <div className="mt-2 rounded-lg bg-muted/50 p-3 flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              Stats
            </p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Medicines</span>
              <span className="font-medium">{medicines.length}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Doses Logged</span>
              <span className="font-medium">{history.length}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Accounts</span>
              <span className="font-medium">{users.length}</span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Delete All Confirmation */}
      <AlertDialog
        open={deleteAllOpen}
        onOpenChange={setDeleteAllOpen}
        title="Delete All Medicines?"
        description="This will permanently delete all medicines and their dose history. This action cannot be undone."
        onConfirm={confirmDeleteAll}
        confirmText="Delete All"
        cancelText="Cancel"
      />
    </div>
  );
}