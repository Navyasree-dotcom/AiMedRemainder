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
  AlertTriangle,
  CalendarDays,
  BarChart3,
  Scan,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useDadCareStore } from "@/lib/dadcare/store";
import { useClock } from "@/hooks/dadcare/use-clock";
import { computeDailyStats, buildDoseLog, lastNDays } from "@/lib/dadcare/dose-log";
import { todayKey, formatTime12 } from "@/lib/dadcare/utils";
import { StatusBadge } from "@/components/dadcare/shared/medicine-ui";
import { HealthTipsCard } from "./health-tips-card";
import { PrescriptionScannerDialog } from "@/components/dadcare/prescription/prescription-scanner-dialog";
import type { DashboardPage } from "@/lib/dadcare/types";
import { cn } from "@/lib/utils";

interface ExtractedMedicine {
  name: string;
  strength: string;
  dosage: string;
  frequency: string;
  times?: string[];
  duration: string;
  instructions?: string;
  confidence: number;
  warnings?: string[];
}

interface DashboardHomeProps {
  onNavigate: (p: DashboardPage) => void;
  onAddMedicine: () => void;
}

export function DashboardHome({ onNavigate, onAddMedicine }: DashboardHomeProps) {
  const [scannerOpen, setScannerOpen] = useState(false);
  const currentUser = useDadCareStore((s) => s.currentUser);
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);
  const addMedicine = useDadCareStore((s) => s.addMedicine);
  const clock = useClock();

  const stats = computeDailyStats(medicines, history);
  const today = todayKey();
  const todayDoses = buildDoseLog(medicines, history, [today]);

  // Weekly adherence data
  const weeklyData = (() => {
    const days = lastNDays(7);
    const result = days.map((day) => {
      const dayDoses = buildDoseLog(medicines, history, [day]);
      const taken = dayDoses.filter((d) => d.status === "Taken").length;
      const total = dayDoses.length;
      const pct = total === 0 ? 0 : Math.round((taken / total) * 100);
      const d = new Date(day);
      const dayLabel = d.toLocaleDateString(undefined, { weekday: "short" });
      const dayNum = d.getDate();
      return { day: dayLabel, dayNum, taken, total, pct, isToday: day === today };
    });
    return result.reverse();
  })();

  const weeklyAvg = weeklyData.length > 0
    ? Math.round(weeklyData.reduce((a, b) => a + b.pct, 0) / weeklyData.length)
    : 0;

  // Fully taken medicines today
  const medicinesTakenToday = medicines.filter((m) => {
    const doses = todayDoses.filter((d) => d.medicineId === m.id);
    return doses.length > 0 && doses.every((d) => d.status === "Taken");
  }).length;

  const pendingMedicines = medicines.length - medicinesTakenToday;

  // Upcoming (pending doses in the future)
  const upcoming = todayDoses
    .filter((d) => d.status === "Pending")
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime))
    .slice(0, 4);

  // Missed today
  const missedToday = todayDoses
    .filter((d) => d.status === "Missed")
    .slice(0, 3);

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
              Welcome Dad ❤️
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
            <div className="flex gap-2 flex-wrap justify-end">
              <Button
                variant="outline"
                onClick={() => setScannerOpen(true)}
                className="bg-white/10 text-white hover:bg-white/20 border-white/20"
              >
                <Scan className="h-4 w-4" />
                Scan Prescription
              </Button>
              <Button
                variant="secondary"
                onClick={onAddMedicine}
                className="bg-white text-primary hover:bg-white/90"
              >
                <Plus className="h-4 w-4" />
                Add Medicine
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
          label="Taken Today"
          value={stats.taken}
          accent="emerald"
          delay={0.05}
        />
        <StatCard
          icon={AlertTriangle}
          label="Missed Today"
          value={stats.missed}
          accent="rose"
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

      {/* Main content grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Upcoming + Missed */}
        <div className="space-y-6 lg:col-span-2">
          {/* Today's Doses */}
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Activity className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-semibold">Upcoming Medicines</h3>
                  <p className="text-xs text-muted-foreground">
                    {stats.pending} pending · {stats.taken} of {stats.total} completed
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate("tracker")}>
                View tracker
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            {upcoming.length === 0 && missedToday.length === 0 ? (
              <EmptyDoses hasMedicines={medicines.length > 0} onAdd={onAddMedicine} />
            ) : (
              <div className="space-y-2.5">
                {upcoming.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/15 text-amber-500">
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
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markTaken(d.medicineId, d.scheduledTime)}
                        className="h-8"
                      >
                        Mark Taken
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Missed Medicines */}
          {missedToday.length > 0 && (
            <Card className="border-rose-500/20 bg-rose-500/5 p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-500/15 text-rose-500">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-semibold text-rose-600 dark:text-rose-400">Missed Medicines</h3>
                  <p className="text-xs text-muted-foreground">
                    {missedToday.length} dose{missedToday.length === 1 ? "" : "s"} missed today
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {missedToday.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-rose-500/20 bg-background/50 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-rose-500/15 text-rose-500">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{d.medicineName}</p>
                        <p className="text-xs text-muted-foreground">
                          {d.dosage} · {formatTime12(d.scheduledTime)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status="Missed" />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markTaken(d.medicineId, d.scheduledTime)}
                        className="h-8 border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        Take Now
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right sidebar */}
        <div className="space-y-6">
          {/* Today's Progress */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/10 text-violet-500">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-semibold">Today&apos;s Progress</h3>
                <p className="text-xs text-muted-foreground">
                  {stats.completion}% completion rate
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <Progress value={stats.completion} className="h-3" />
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-emerald-500/10 px-2 py-2">
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{stats.taken}</p>
                  <p className="text-[10px] text-muted-foreground">Taken</p>
                </div>
                <div className="rounded-lg bg-amber-500/10 px-2 py-2">
                  <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{stats.pending}</p>
                  <p className="text-[10px] text-muted-foreground">Pending</p>
                </div>
                <div className="rounded-lg bg-rose-500/10 px-2 py-2">
                  <p className="text-lg font-bold text-rose-600 dark:text-rose-400">{stats.missed}</p>
                  <p className="text-[10px] text-muted-foreground">Missed</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Weekly Adherence Score */}
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-semibold">Weekly Adherence</h3>
                  <p className="text-xs text-muted-foreground">
                    Average: {weeklyAvg}%
                  </p>
                </div>
              </div>
              <div className="rounded-full bg-primary/10 px-3 py-1">
                <span className="text-sm font-bold text-primary">{weeklyAvg}%</span>
              </div>
            </div>

            {/* Bar chart */}
            <div className="flex items-end gap-1.5" style={{ height: "100px" }}>
              {weeklyData.map((d) => (
                <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[9px] font-medium tabular-nums text-muted-foreground">
                    {d.total > 0 ? `${d.pct}%` : "-"}
                  </span>
                  <div className="w-full rounded-t-md bg-muted relative" style={{ height: "70px" }}>
                    <div
                      className={cn(
                        "absolute bottom-0 left-0 right-0 rounded-t-md transition-all duration-500",
                        d.isToday
                          ? "gradient-primary"
                          : d.pct >= 80
                            ? "bg-emerald-500"
                            : d.pct >= 50
                              ? "bg-amber-500"
                              : d.total > 0
                                ? "bg-rose-500"
                                : "bg-muted-foreground/20",
                      )}
                      style={{ height: `${d.total > 0 ? Math.max(d.pct, 4) : 4}%` }}
                    />
                  </div>
                  <span className={cn(
                    "text-[10px]",
                    d.isToday ? "font-bold text-primary" : "text-muted-foreground",
                  )}>
                    {d.day}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <HealthTipsCard />
        </div>
      </div>

      {/* Prescription Scanner Dialog */}
      <PrescriptionScannerDialog
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onMedicinesExtracted={async (extractedMedicines: ExtractedMedicine[]) => {
          // Add each extracted medicine to the store
          for (const med of extractedMedicines) {
            if (med.name) {
              const frequencyMap: Record<string, "Once daily" | "Twice daily" | "Three times daily" | "Four times daily" | "As needed"> = {
                "once daily": "Once daily",
                "twice daily": "Twice daily",
                "three times daily": "Three times daily",
                "four times daily": "Four times daily",
                "as needed": "As needed",
              };
              const freq = (frequencyMap[med.frequency?.toLowerCase() || ""] || "Once daily") as "Once daily" | "Twice daily" | "Three times daily" | "Four times daily" | "As needed";
              
              await addMedicine({
                name: med.name,
                strength: med.strength || "",
                dosage: med.dosage || "",
                frequency: freq,
                scheduledTimes: med.times?.length ? med.times : ["08:00"],
                duration: med.duration || "As needed",
                instructions: med.instructions || "",
              });
            }
          }
        }}
      />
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
  rose: {
    bg: "bg-rose-500/10",
    text: "text-rose-500",
    ring: "",
    bar: "bg-rose-500",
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
          ? "Every dose for today has been taken. Great job keeping Dad healthy!"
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
