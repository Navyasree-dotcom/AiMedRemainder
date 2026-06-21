"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  Bell,
  Moon,
  Sun,
  Trash2,
  Download,
  Upload,
  ShieldCheck,
  User as UserIcon,
  LogOut,
  Database,
  FlaskConical,
  Mail,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Smartphone,
  RefreshCw,
  Wifi,
  WifiOff,
  MonitorSmartphone,
  BellOff,
  Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useDadCareStore } from "@/lib/dadcare/store";
import { isNativeApp, isNativeAndroid } from "@/lib/dadcare/platform";
import {
  getNativePermissionStatus,
  initNativeNotifications,
} from "@/lib/dadcare/native-notifications";
import {
  notificationsSupported,
  requestPermission,
} from "@/lib/dadcare/notifications";
import { useMounted } from "@/hooks/dadcare/use-mounted";
import { useNotificationPermission } from "@/hooks/dadcare/use-notification-permission";
import { canInstall, isInstalled, isStandalone, promptInstall, getSWRegistration } from "@/lib/dadcare/pwa";

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const currentUser = useDadCareStore((s) => s.currentUser);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const settings = useDadCareStore((s) => s.settings);
  const setNotificationsEnabled = useDadCareStore((s) => s.setNotificationsEnabled);
  const setSoundEnabled = useDadCareStore((s) => s.setSoundEnabled);
  const deleteAllMedicines = useDadCareStore((s) => s.deleteAllMedicines);
  const exportData = useDadCareStore((s) => s.exportData);
  const importData = useDadCareStore((s) => s.importData);
  const seedDemoData = useDadCareStore((s) => s.seedDemoData);
  const logout = useDadCareStore((s) => s.logout);
  const { toast } = useToast();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nativePermStatus, setNativePermStatus] = useState<string>("unknown");

  const isNative = isNativeApp();
  const isAndroidNative = isNativeAndroid();

  // PWA status - computed without useEffect
  const pwaState = (() => {
    if (typeof window === "undefined") return { installAvailable: false, installed: false, online: true, swActive: false };
    return {
      installAvailable: !isNative && canInstall(),
      installed: isInstalled() || isStandalone(),
      online: navigator.onLine,
      swActive: !isNative && !!getSWRegistration()?.active,
    };
  })();

  const permission = useNotificationPermission();

  // Check native permission status on mount
  useEffect(() => {
    if (isNative) {
      getNativePermissionStatus().then((status) => {
        if (status) {
          setNativePermStatus(status.display);
        }
      });
    }
  }, [isNative]);

  const isDark = mounted && theme === "dark";

  async function handleNotificationsToggle(checked: boolean) {
    if (checked) {
      if (isNative) {
        // Native Android path: initialize Capacitor local notifications
        const ok = await initNativeNotifications();
        if (ok) {
          setNotificationsEnabled(true);
          const permStatus = await getNativePermissionStatus();
          setNativePermStatus(permStatus?.display || "unknown");
          toast({
            title: "Native notifications enabled",
            description:
              "Medicine reminders will appear even when the app is closed, on the lock screen, and while using other apps.",
          });
        } else {
          toast({
            title: "Permission denied",
            description:
              "Please allow notifications in your device settings to enable medicine reminders.",
            variant: "destructive",
          });
          setNotificationsEnabled(false);
        }
      } else {
        // Web PWA path
        if (!notificationsSupported()) {
          toast({
            title: "Not supported",
            description: "Your browser doesn't support notifications.",
            variant: "destructive",
          });
          return;
        }
        const perm = await requestPermission();
        if (perm !== "granted") {
          toast({
            title: "Permission denied",
            description:
              "Please allow notifications in your browser to enable reminders.",
            variant: "destructive",
          });
          setNotificationsEnabled(false);
          return;
        }
        setNotificationsEnabled(true);
        toast({
          title: "Notifications enabled",
          description: "You'll be reminded when it's time for a dose. Works in background!",
        });
      }
    } else {
      setNotificationsEnabled(false);
      toast({ title: "Notifications disabled" });
    }
  }

  async function handleInstall() {
    const accepted = await promptInstall();
    if (accepted) {
      toast({ title: "App installed!", description: "DadCare is now installed on your device." });
    }
  }

  function handleExport() {
    const json = exportData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dadcare-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Data exported", description: "Your backup file has been downloaded." });
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importData(String(reader.result));
      if (res.ok) {
        toast({
          title: "Data imported",
          description: "Your DadCare data has been restored.",
        });
      } else {
        toast({
          title: "Import failed",
          description: res.error,
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleDeleteAll() {
    deleteAllMedicines();
    setConfirmDelete(false);
    toast({
      title: "All medicines deleted",
      description: "Your medicine list and history have been cleared.",
      variant: "destructive",
    });
  }

  function handleSeedDemo() {
    seedDemoData();
    toast({
      title: "Demo data added",
      description: "A few sample medicines have been added to explore with.",
    });
  }

  const initials = (currentUser?.name ?? "Dad")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Determine effective permission display
  const effectivePermission = isNative
    ? nativePermStatus
    : permission;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage notifications, appearance, and your data.
        </p>
      </div>

      {/* Account */}
      <SettingsSection icon={UserIcon} title="Account" description="Your DadCare profile">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="gradient-primary text-white text-base font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{currentUser?.name ?? "Dad"}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Mail className="h-3.5 w-3.5" />
              <span className="truncate">{currentUser?.email}</span>
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={logout} className="gap-1.5">
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </SettingsSection>

      {/* Notifications & Sound */}
      <SettingsSection
        icon={Bell}
        title="Notifications & Sound"
        description={
          isNative
            ? "Native Android notifications with exact alarm timing"
            : "Push notifications, reminders, and alerts"
        }
      >
        <div className="space-y-1">
          {/* Native notification info banner */}
          {isNative && (
            <div className="mb-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
              <div className="flex items-start gap-2">
                <Smartphone className="h-4 w-4 mt-0.5 text-primary" />
                <div>
                  <p className="text-xs font-medium text-primary">
                    Native Android Notifications Active
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Reminders work when the app is closed, on the lock screen, and while using other apps. Uses the device&apos;s default notification sound and vibration.
                  </p>
                </div>
              </div>
            </div>
          )}

          <ToggleRow
            icon={settings.notificationsEnabled ? Bell : BellOff}
            title={isNative ? "Medicine Reminders" : "Push Notifications"}
            description={
              isNative
                ? effectivePermission === "granted"
                  ? "Native Android notifications active. Works even when app is closed."
                  : effectivePermission === "denied"
                    ? "Notifications blocked. Open device Settings > Apps > DadCare to enable."
                    : "Enable OS-level notifications for reliable medicine reminders."
                : effectivePermission === "unsupported"
                  ? "Notifications aren't supported in this browser."
                  : effectivePermission === "denied"
                    ? "Blocked in browser settings. Please enable site notifications."
                    : "Get reminders even when the app is minimized. Works in background via Service Worker."
            }
            checked={
              isNative
                ? settings.notificationsEnabled && effectivePermission === "granted"
                : settings.notificationsEnabled && effectivePermission === "granted"
            }
            onCheckedChange={handleNotificationsToggle}
            disabled={
              isNative
                ? false // Always allow toggle on native (we can request permission)
                : effectivePermission === "unsupported" || effectivePermission === "denied"
            }
          />

          {effectivePermission === "granted" && settings.notificationsEnabled && (
            <div className="ml-1 mt-1 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isNative
                ? "Native notifications active - reminders work when app is closed"
                : "Push notifications active - reminders work in background"}
            </div>
          )}
          {effectivePermission === "denied" && (
            <div className="ml-1 mt-1 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              {isNative
                ? "Notifications are blocked. Open device Settings > Apps > DadCare > Notifications to enable."
                : "Notifications are blocked. Update your browser site settings to allow them."}
            </div>
          )}

          <div className="my-3 h-px bg-border" />

          {/* Sound toggle - hidden on native since device handles sound */}
          {!isNative && (
            <>
              <ToggleRow
                icon={settings.soundEnabled ? Volume2 : VolumeX}
                title="Notification Sound"
                description="Play a sound when a medicine reminder triggers."
                checked={settings.soundEnabled}
                onCheckedChange={setSoundEnabled}
              />
              <div className="my-3 h-px bg-border" />
            </>
          )}

          <div className="ml-1 mt-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Reminder behavior:</span>
              {isNative ? (
                <>
                  {" "}Native Android notification at the exact scheduled time.
                  Second reminder after 15 minutes.
                  Urgent alert after 30 minutes if not taken.
                  Works when app is closed, on lock screen, and in other apps.
                </>
              ) : (
                <>
                  {" "}Normal reminder at scheduled time. Second reminder after 15 minutes.
                  Urgent alert after 30 minutes if not taken.
                </>
              )}
            </p>
          </div>
        </div>
      </SettingsSection>

      {/* PWA / App Settings */}
      <SettingsSection
        icon={MonitorSmartphone}
        title={isNative ? "App Info" : "App & PWA"}
        description={
          isNative
            ? "Native Android application"
            : "Installation, offline support, and background features"
        }
      >
        <div className="space-y-3">
          {/* Native app indicator */}
          {isNative && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <div>
                <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                  Native Android App
                </p>
                <p className="text-xs text-muted-foreground">
                  DadCare is running as a native Android application with full notification support.
                </p>
              </div>
            </div>
          )}

          {/* Install Button (web only) */}
          {!isNative && !pwaState.installed && pwaState.installAvailable && (
            <Button
              onClick={handleInstall}
              className="w-full justify-start gap-3 gradient-primary text-white"
            >
              <Download className="h-4 w-4" />
              <div className="text-left">
                <div className="text-sm font-semibold">Install DadCare App</div>
                <div className="text-xs text-white/80">Add to home screen for the best experience</div>
              </div>
            </Button>
          )}

          {!isNative && pwaState.installed && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <div>
                <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">App Installed</p>
                <p className="text-xs text-muted-foreground">DadCare is running as a standalone app.</p>
              </div>
            </div>
          )}

          {/* Status indicators */}
          <div className="grid grid-cols-2 gap-2">
            <StatusPill
              icon={pwaState.online ? Wifi : WifiOff}
              label="Network"
              value={pwaState.online ? "Online" : "Offline"}
              active={pwaState.online}
            />
            <StatusPill
              icon={Smartphone}
              label="Mode"
              value={isNative ? "Native" : pwaState.installed ? "App" : "Browser"}
              active={isNative || pwaState.installed}
            />
            <StatusPill
              icon={Bell}
              label="Notifications"
              value={
                effectivePermission === "granted" ? "Enabled"
                  : effectivePermission === "denied" ? "Blocked"
                  : "Off"
              }
              active={effectivePermission === "granted"}
            />
            {isNative ? (
              <StatusPill
                icon={CheckCircle2}
                label="Engine"
                value="Native OS"
                active={true}
              />
            ) : (
              <StatusPill
                icon={RefreshCw}
                label="Service Worker"
                value={pwaState.swActive ? "Active" : "Inactive"}
                active={pwaState.swActive}
              />
            )}
          </div>
        </div>
      </SettingsSection>

      {/* Appearance */}
      <SettingsSection
        icon={ShieldCheck}
        title="Appearance"
        description="Theme and visual preferences"
      >
        <ToggleRow
          icon={isDark ? Moon : Sun}
          title="Dark Mode"
          description="Switch between light and dark themes."
          checked={isDark}
          onCheckedChange={(v) => setTheme(v ? "dark" : "light")}
          disabled={!mounted}
        />
      </SettingsSection>

      {/* Data */}
      <SettingsSection
        icon={Database}
        title="Data Management"
        description="Backup, restore, or clear your data — all stored locally"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="outline" onClick={handleExport} className="justify-start gap-2">
            <Download className="h-4 w-4 text-primary" />
            <div className="text-left">
              <div className="text-sm font-medium">Export Data</div>
              <div className="text-xs text-muted-foreground">Download a JSON backup</div>
            </div>
          </Button>

          <label className="cursor-pointer">
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImport}
            />
            <Button variant="outline" className="w-full justify-start gap-2" asChild>
              <span>
                <Upload className="h-4 w-4 text-primary" />
                <span className="text-left">
                  <span className="block text-sm font-medium">Import Data</span>
                  <span className="block text-xs text-muted-foreground">Restore from a backup</span>
                </span>
              </span>
            </Button>
          </label>

          <Button
            variant="outline"
            onClick={handleSeedDemo}
            className="justify-start gap-2"
            disabled={medicines.length > 0}
          >
            <FlaskConical className="h-4 w-4 text-emerald-500" />
            <div className="text-left">
              <div className="text-sm font-medium">Load Demo Data</div>
              <div className="text-xs text-muted-foreground">Add sample medicines</div>
            </div>
          </Button>

          <Button
            variant="outline"
            onClick={() => setConfirmDelete(true)}
            className="justify-start gap-2 border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
            disabled={medicines.length === 0 && history.length === 0}
          >
            <Trash2 className="h-4 w-4" />
            <div className="text-left">
              <div className="text-sm font-medium">Delete All Medicines</div>
              <div className="text-xs text-muted-foreground">Clear medicines & history</div>
            </div>
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <Stat label="Medicines" value={medicines.length} />
          <Stat label="Doses logged" value={history.length} />
          <Stat label="Account" value={1} />
        </div>
      </SettingsSection>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all medicines?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all {medicines.length} medicine
              {medicines.length === 1 ? "" : "s"} and {history.length} history
              {history.length === 1 ? " entry" : " entries"}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAll}
              className="bg-rose-500 text-white hover:bg-rose-600"
            >
              <Trash2 className="h-4 w-4" />
              Delete Everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Bell;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold">{title}</h2>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        {children}
      </Card>
    </motion.div>
  );
}

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  icon: typeof Bell;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <Label className="text-sm font-medium">{title}</Label>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-3 py-3">
      <p className="text-xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function StatusPill({
  icon: Icon,
  label,
  value,
  active,
}: {
  icon: typeof Bell;
  label: string;
  value: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2">
      <Icon className={`h-3.5 w-3.5 ${active ? "text-emerald-500" : "text-muted-foreground"}`} />
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className={`text-xs font-medium ${active ? "text-emerald-600 dark:text-emerald-400" : ""}`}>
          {value}
        </p>
      </div>
    </div>
  );
}