"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  BellOff,
  Send,
  CheckCircle2,
  AlertCircle,
  Wifi,
  WifiOff,
  Smartphone,
  RefreshCw,
  Loader2,
  Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { usePushSubscription } from "@/hooks/app/use-push-subscription";
import { cn } from "@/lib/utils";

/**
 * Push Notification settings section.
 *
 * Shows the current notification permission, push subscription status, and
 * provides controls to enable/disable, test, and troubleshoot notifications.
 */
export function PushNotificationsSection() {
  const push = usePushSubscription();
  const { toast } = useToast();
  const [busy, setBusy] = useState<"enable" | "disable" | "test" | null>(null);

  async function handleEnable(checked: boolean) {
    if (checked) {
      setBusy("enable");
      const ok = await push.subscribe();
      setBusy(null);
      if (ok) {
        toast({
          title: "Push notifications enabled",
          description: "You'll receive medicine reminders even when the app is closed.",
        });
      } else {
        toast({
          title: "Could not enable notifications",
          description: push.permission === "denied"
            ? "Notification permission is blocked. Please enable it in your browser settings."
            : "Please allow notification permission when prompted.",
          variant: "destructive",
        });
      }
    } else {
      setBusy("disable");
      await push.unsubscribe();
      setBusy(null);
      toast({ title: "Push notifications disabled" });
    }
  }

  async function handleTest() {
    setBusy("test");
    const res = await push.sendTest();
    setBusy(null);
    if (res.ok) {
      toast({
        title: "Test notification sent",
        description: "Check your device — it should appear within a few seconds.",
      });
    } else {
      toast({
        title: "Test failed",
        description: res.error || "Something went wrong.",
        variant: "destructive",
      });
    }
  }

  const isEnabled = push.subscriptionState === "subscribed";
  const isUnsupported = !push.supported;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <span
            className={cn(
              "grid h-10 w-10 place-items-center rounded-xl",
              isEnabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
          >
            {isEnabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </span>
          <div>
            <h2 className="font-semibold">Push Notifications</h2>
            <p className="text-xs text-muted-foreground">
              Receive medicine reminders even when the app is closed
            </p>
          </div>
        </div>

        {isUnsupported ? (
          <UnsupportedBanner />
        ) : (
          <>
            {/* Status grid */}
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <StatusCard
                icon={push.permission === "granted" ? CheckCircle2 : AlertCircle}
                label="Permission"
                value={push.permission}
                color={
                  push.permission === "granted"
                    ? "text-emerald-500"
                    : push.permission === "denied"
                      ? "text-rose-500"
                      : "text-amber-500"
                }
              />
              <StatusCard
                icon={isEnabled ? Wifi : WifiOff}
                label="Subscription"
                value={push.subscriptionState}
                color={
                  isEnabled
                    ? "text-emerald-500"
                    : push.subscriptionState === "pending"
                      ? "text-amber-500"
                      : "text-muted-foreground"
                }
              />
              <StatusCard
                icon={Smartphone}
                label="Device"
                value="Connected"
                color="text-primary"
              />
            </div>

            {/* Error display */}
            {push.error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900/40 dark:bg-rose-950/20">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">Subscription Error</p>
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{push.error}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Enable/disable toggle */}
            <div className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 place-items-center rounded-lg bg-muted text-muted-foreground">
                  {isEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                </span>
                <div>
                  <Label className="text-sm font-medium">
                    {isEnabled ? "Notifications Enabled" : "Enable Push Notifications"}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {push.permission === "denied"
                      ? "Permission blocked — enable in browser settings."
                      : isEnabled
                        ? "Reminders will be delivered server-side via push."
                        : "Subscribe to receive background push notifications."}
                  </p>
                </div>
              </div>
              <Switch
                checked={isEnabled}
                onCheckedChange={handleEnable}
                disabled={
                  isUnsupported ||
                  push.permission === "denied" ||
                  busy === "enable" ||
                  busy === "disable" ||
                  (push.subscriptionState === "pending" && !push.error)
                }
              />
            </div>

            {/* Action buttons */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleTest}
                disabled={!isEnabled || busy === "test"}
                className="gap-1.5"
              >
                {busy === "test" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send Test Notification
              </Button>
              {push.permission === "denied" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    toast({
                      title: "How to unblock notifications",
                      description: "Click the lock icon in your browser's address bar → Site settings → Allow notifications.",
                    });
                  }}
                  className="gap-1.5"
                >
                  <Info className="h-4 w-4" />
                  How to unblock
                </Button>
              )}
            </div>

            {/* Troubleshooting */}
            <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Info className="h-3.5 w-3.5" />
                Troubleshooting
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                <li>• Make sure notifications are allowed in your browser settings.</li>
                <li>• On mobile, enable notifications for the browser app in OS settings.</li>
                <li>• Install the app as a PWA for the best experience.</li>
                <li>• Keep the browser running in the background for reliable delivery.</li>
                <li>• iOS requires the PWA to be installed for push notifications.</li>
              </ul>
            </div>
          </>
        )}
      </Card>
    </motion.div>
  );
}

function StatusCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Bell;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={cn("h-4 w-4", color)} />
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
      </div>
      <p className={cn("mt-1 text-sm font-semibold capitalize", color)}>{value}</p>
    </div>
  );
}

function UnsupportedBanner() {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div>
          <p className="font-medium text-amber-700 dark:text-amber-400">
            Push notifications not supported
          </p>
          <p className="mt-1 text-xs text-amber-700/80 dark:text-amber-400/80">
            Your browser doesn't support the Push API. Try Chrome, Edge, or Samsung
            Internet on desktop or Android. On iOS, install the app as a PWA first.
          </p>
        </div>
      </div>
    </div>
  );
}
