"use client";

import { useState } from "react";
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
  Send,
  Loader2,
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
import { useAppStore } from "@/lib/app/store";
import {
  notificationsSupported,
  requestPermission,
  scheduleTestReminder,
} from "@/lib/app/reminder-scheduler";
import { useMounted } from "@/hooks/app/use-mounted";
import { useNotificationPermission } from "@/hooks/app/use-notification-permission";

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const currentUser = useAppStore((s) => s.currentUser);
  const medicines = useAppStore((s) => s.medicines);
  const history = useAppStore((s) => s.history);
  const settings = useAppStore((s) => s.settings);
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled);
  const deleteAllMedicines = useAppStore((s) => s.deleteAllMedicines);
  const exportData = useAppStore((s) => s.exportData);
  const importData = useAppStore((s) => s.importData);
  const seedDemoData = useAppStore((s) => s.seedDemoData);
  const logout = useAppStore((s) => s.logout);
  const { toast } = useToast();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [testing, setTesting] = useState(false);
  const permission = useNotificationPermission();

  const isDark = mounted && theme === "dark";

  async function handleTestReminder() {
    setTesting(true);
    const res = await scheduleTestReminder();
    setTesting(false);
    if (res.ok) {
      toast({
        title: "Test reminder scheduled",
        description: "A notification will appear in about 1 minute.",
      });
    } else {
      toast({
        title: "Could not schedule test",
        description: res.error || "Please enable notifications first.",
        variant: "destructive",
      });
    }
  }

  async function handleNotificationsToggle(checked: boolean) {
    if (checked) {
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
        description: "You'll be reminded when it's time for a dose.",
      });
    } else {
      setNotificationsEnabled(false);
      toast({ title: "Notifications disabled" });
    }
  }

  function handleExport() {
    const json = exportData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `medicine-reminder-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
          description: "Your AI Medicine Reminder data has been restored.",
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

  const initials = (currentUser?.name ?? "User")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage notifications, appearance, and your data.
        </p>
      </div>

      {/* Account */}
      <SettingsSection icon={UserIcon} title="Account" description="Your account profile">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="gradient-primary text-white text-base font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{currentUser?.name ?? "User"}</p>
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

      {/* Preferences */}
      <SettingsSection
        icon={ShieldCheck}
        title="Preferences"
        description="Notifications and appearance"
      >
        <div className="space-y-1">
          <ToggleRow
            icon={Bell}
            title="Browser Notifications"
            description={
              permission === "unsupported"
                ? "Notifications aren't supported in this browser."
                : permission === "denied"
                  ? "Blocked in browser settings. Please enable site notifications."
                  : "Get a reminder when it's time to take a dose."
            }
            checked={settings.notificationsEnabled && permission === "granted"}
            onCheckedChange={handleNotificationsToggle}
            disabled={permission === "unsupported" || permission === "denied"}
          />
          {permission === "granted" && settings.notificationsEnabled && (
            <div className="ml-1 mt-1 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Notification permission granted
            </div>
          )}
          {permission === "denied" && (
            <div className="ml-1 mt-1 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5" />
              Notifications are blocked. Update your browser site settings to allow them.
            </div>
          )}

          {settings.notificationsEnabled && (
            <div className="mt-3 flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestReminder}
                disabled={testing}
                className="gap-1.5"
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Test Reminder
              </Button>
              <span className="text-xs text-muted-foreground">
                Sends a test notification in ~1 minute
              </span>
            </div>
          )}

          <div className="my-3 h-px bg-border" />

          <ToggleRow
            icon={isDark ? Moon : Sun}
            title="Dark Mode"
            description="Switch between light and dark themes."
            checked={isDark}
            onCheckedChange={(v) => setTheme(v ? "dark" : "light")}
            disabled={!mounted}
          />
        </div>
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
