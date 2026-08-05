"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Pill,
  CheckCircle2,
  Clock,
  TrendingUp,
  Plus,
  ArrowRight,
  Activity,
  Scan,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAppStore } from "@/lib/app/store";
import { useClock } from "@/hooks/app/use-clock";
import { computeDailyStats, buildDoseLog } from "@/lib/app/dose-log";
import { todayKey, formatTime12 } from "@/lib/app/utils";
import { StatusBadge } from "@/components/app/shared/medicine-ui";
import { HealthTipsCard } from "./health-tips-card";
import { ScanPrescriptionDialog } from "./scan-prescription-dialog";
import type { DashboardPage } from "@/lib/app/types";
import { cn } from "@/lib/utils";

interface DashboardHomeProps {
  onNavigate: (p: DashboardPage) => void;
  onAddMedicine: () => void;
}

export function DashboardHome({ onNavigate, onAddMedicine }: DashboardHomeProps) {
  const currentUser = useAppStore((s) => s.currentUser);
  const medicines = useAppStore((s) => s.medicines);
  const history = useAppStore((s) => s.history);
  const markTaken = useAppStore((s) => s.markTaken);
  const clock = useClock();
  const [scanOpen, setScanOpen] = useState(false);

  const stats = computeDailyStats(medicines, history);
  const today = todayKey();
  const todayDoses = buildDoseLog(medicines, history, [today]);

  // Fully taken medicines today (all doses taken)
  const medicinesTakenToday = medicines.filter((m) => {
    const doses = todayDoses.filter((d) => d.medicineId === m.id);
    return doses.length > 0 && doses.every((d) => d.status === "Taken");
  }).length;

  const pendingMedicines = medicines.length - medicinesTakenToday;

  const upcoming = todayDoses
    .filter((d) => d.status !== "Taken")
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Welcome card */}
      <Card className="relative overflow-hidden border-0 gradient-primary p-6 text-white shadow-glow sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-15" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-white/80">
              {clock?.dateStr ?? "Welcome"}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Welcome back 👋
            </h1>
            <p className="mt-2 max-w-md text-white/90">
              {medicines.length === 0
                ? "Let's set up your first medicine reminder to get started."
                : `You have ${stats.pending + stats.missed} dose${
                    stats.pending + stats.missed === 1 ? "" : "s"
                  } remaining today. You've got this!`}
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            {clock && (
              <div className="rounded-2xl bg-white/15 px-5 py-3 text-center backdrop-blur-sm">
                <div className="text-2xl font-bold tabular-nums sm:text-3xl">
                  {clock.timeStr}
                </div>
                <div className="text-xs text-white/80">Current time</div>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                onClick={onAddMedicine}
                className="bg-white text-primary hover:bg-white/90"
              >
                <Plus className="h-4 w-4" />
                Add Medicine
              </Button>
              <Button
                variant="secondary"
                onClick={() => setScanOpen(true)}
                className="bg-white/90 text-primary hover:bg-white"
              >
                <Scan className="h-4 w-4" />
                Scan Prescription
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Statistics cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Pill}
          label="Total Medicines"
          value={medicines.length}
          accent="primary"
          delay={0}
        />
        <StatCard
          icon={CheckCircle2}
          label="Medicines Taken Today"
          value={medicinesTakenToday}
          accent="emerald"
          delay={0.05}
        />
        <StatCard
          icon={Clock}
          label="Pending Medicines"
          value={pendingMedicines}
          accent="amber"
          delay={0.1}
        />
        <StatCard
          icon={TrendingUp}
          label="Completion"
          value={`${stats.completion}%`}
          accent="violet"
          delay={0.15}
          progress={stats.completion}
        />
      </div>

      {/* Lower grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming doses */}
        <Card className="lg:col-span-2 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-semibold">Today&apos;s Doses</h3>
                <p className="text-xs text-muted-foreground">
                  {stats.taken} of {stats.total} doses completed
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("tracker")}>
              View tracker
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          {upcoming.length === 0 ? (
            <EmptyDoses hasMedicines={medicines.length > 0} onAdd={onAddMedicine} />
          ) : (
            <div className="space-y-2.5">
              {upcoming.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "grid h-9 w-9 place-items-center rounded-lg",
                        d.status === "Missed"
                          ? "bg-rose-500/15 text-rose-500"
                          : "bg-amber-500/15 text-amber-500",
                      )}
                    >
                      <Clock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{d.medicineName}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.dosage} · {formatTime12(d.scheduledTime)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={d.status} />
                    {d.status !== "Taken" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markTaken(d.medicineId, d.scheduledTime)}
                        className="h-8"
                      >
                        Mark Taken
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <HealthTipsCard />
      </div>

      <ScanPrescriptionDialog open={scanOpen} onOpenChange={setScanOpen} />
    </div>
  );
}

const ACCENT_CLASSES: Record<
  string,
  { bg: string; text: string; ring: string; bar: string }
> = {
  primary: {
    bg: "bg-primary/10",
    text: "text-primary",
    ring: "group-hover:shadow-glow",
    bar: "bg-primary",
  },
  emerald: {
    bg: "bg-emerald-500/10",
    text: "text-emerald-500",
    ring: "group-hover:shadow-glow-green",
    bar: "bg-emerald-500",
  },
  amber: {
    bg: "bg-amber-500/10",
    text: "text-amber-500",
    ring: "",
    bar: "bg-amber-500",
  },
  violet: {
    bg: "bg-violet-500/10",
    text: "text-violet-500",
    ring: "",
    bar: "bg-violet-500",
  },
};

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
  delay,
  progress,
}: {
  icon: typeof Pill;
  label: string;
  value: number | string;
  accent: keyof typeof ACCENT_CLASSES;
  delay: number;
  progress?: number;
}) {
  const a = ACCENT_CLASSES[accent];
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
    >
      <Card
        className={cn(
          "group relative overflow-hidden p-5 transition-all hover:-translate-y-0.5",
          a.ring,
        )}
      >
        <div className="flex items-center justify-between">
          <span
            className={cn(
              "grid h-11 w-11 place-items-center rounded-xl transition-transform group-hover:scale-110",
              a.bg,
              a.text,
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-4 text-3xl font-extrabold tracking-tight tabular-nums">
          {value}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
        {typeof progress === "number" && (
          <Progress value={progress} className="mt-3 h-1.5" />
        )}
      </Card>
    </motion.div>
  );
}

function EmptyDoses({
  hasMedicines,
  onAdd,
}: {
  hasMedicines: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
        <CheckCircle2 className="h-7 w-7" />
      </span>
      <p className="mt-4 font-semibold">
        {hasMedicines ? "All caught up! 🎉" : "No medicines yet"}
      </p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {hasMedicines
          ? "Every dose for today has been taken. Great job staying on track!"
          : "Add your first medicine to start tracking doses."}
      </p>
      {!hasMedicines && (
        <Button onClick={onAdd} className="mt-4">
          <Plus className="h-4 w-4" />
          Add Medicine
        </Button>
      )}
    </div>
  );
}
