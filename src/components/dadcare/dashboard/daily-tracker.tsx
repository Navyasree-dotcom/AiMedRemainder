"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  CheckCircle2,
  Clock,
  CircleX,
  Pill,
  Sunrise,
  Sun,
  Moon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useDadCareStore } from "@/lib/dadcare/store";
import { buildDoseLog, computeDailyStats } from "@/lib/dadcare/dose-log";
import { todayKey, formatTime12, compareTime } from "@/lib/dadcare/utils";
import {
  MedicineTypeIcon,
  StatusBadge,
  STATUS_META,
} from "@/components/dadcare/shared/medicine-ui";
import { cn } from "@/lib/utils";

export function DailyTracker() {
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);

  const today = todayKey();
  const stats = useMemo(
    () => computeDailyStats(medicines, history),
    [medicines, history],
  );
  const doses = useMemo(
    () => buildDoseLog(medicines, history, [today]),
    [medicines, history, today],
  );

  // Group doses into morning / afternoon / evening for a nicer layout.
  const groups = useMemo(() => {
    const g = { morning: [] as typeof doses, afternoon: [] as typeof doses, evening: [] as typeof doses };
    for (const d of [...doses].sort((a, b) => compareTime(a.scheduledTime, b.scheduledTime))) {
      const hour = Number(d.scheduledTime.split(":")[0]);
      if (hour < 12) g.morning.push(d);
      else if (hour < 17) g.afternoon.push(d);
      else g.evening.push(d);
    }
    return g;
  }, [doses]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Daily Tracker</h1>
        <p className="text-sm text-muted-foreground">
          A clear view of today&apos;s medication progress.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={Pill}
          label="Today's Medicines"
          value={stats.total}
          accent="primary"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Taken"
          value={stats.taken}
          accent="emerald"
        />
        <SummaryCard
          icon={CircleX}
          label="Missed"
          value={stats.missed}
          accent="rose"
        />
        <SummaryCard
          icon={Clock}
          label="Pending"
          value={stats.pending}
          accent="amber"
        />
      </div>

      {/* Progress */}
      <Card className="overflow-hidden p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl gradient-primary text-white">
              <Activity className="h-6 w-6" />
            </span>
            <div>
              <h3 className="text-lg font-semibold">Today&apos;s Progress</h3>
              <p className="text-sm text-muted-foreground">
                {stats.taken} of {stats.total} doses completed
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-extrabold tabular-nums gradient-text">
              {stats.completion}%
            </div>
            <p className="text-xs text-muted-foreground">Completion</p>
          </div>
        </div>

        <div className="mt-5">
          <Progress value={stats.completion} className="h-3" />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>

        {stats.total > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <Legend className="text-emerald-500" label="Taken" value={stats.taken} />
            <Legend className="text-amber-500" label="Pending" value={stats.pending} />
            <Legend className="text-rose-500" label="Missed" value={stats.missed} />
          </div>
        )}
      </Card>

      {/* Time-grouped doses */}
      {stats.total === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl bg-primary/10 text-primary">
            <Pill className="h-8 w-8" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">Nothing scheduled today</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add medicines from the Medicines page to see today&apos;s doses here.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <TimeGroup
            title="Morning"
            icon={Sunrise}
            doses={groups.morning}
            onMark={markTaken}
          />
          <TimeGroup
            title="Afternoon"
            icon={Sun}
            doses={groups.afternoon}
            onMark={markTaken}
          />
          <TimeGroup
            title="Evening"
            icon={Moon}
            doses={groups.evening}
            onMark={markTaken}
          />
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Pill;
  label: string;
  value: number;
  accent: "primary" | "emerald" | "rose" | "amber";
}) {
  const colors: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    emerald: "bg-emerald-500/10 text-emerald-500",
    rose: "bg-rose-500/10 text-rose-500",
    amber: "bg-amber-500/10 text-amber-500",
  };
  return (
    <Card className="p-5">
      <span
        className={cn(
          "grid h-11 w-11 place-items-center rounded-xl",
          colors[accent],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-4 text-3xl font-extrabold tabular-nums">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </Card>
  );
}

function Legend({
  className,
  label,
  value,
}: {
  className: string;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-2 py-2">
      <div className={cn("flex items-center justify-center gap-1 font-semibold", className)}>
        <span className="h-2 w-2 rounded-full bg-current" />
        {value}
      </div>
      <p className="text-muted-foreground">{label}</p>
    </div>
  );
}

function TimeGroup({
  title,
  icon: Icon,
  doses,
  onMark,
}: {
  title: string;
  icon: typeof Sunrise;
  doses: ReturnType<typeof buildDoseLog>;
  onMark: (id: string, time: string) => void;
}) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <h3 className="font-semibold">{title}</h3>
        <span className="ml-auto text-xs text-muted-foreground">
          {doses.length} dose{doses.length === 1 ? "" : "s"}
        </span>
      </div>

      {doses.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          No doses scheduled.
        </p>
      ) : (
        <div className="space-y-2.5">
          {doses.map((d) => (
            <motion.div
              key={d.id}
              layout
              className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-lg",
                    STATUS_META[d.status].className,
                  )}
                >
                  <MedicineTypeIcon
                    type={d.type}
                    className="h-4 w-4"
                  />
                </span>
                <div>
                  <p className="text-sm font-semibold leading-tight">
                    {d.medicineName}
                  </p>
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
                    className="h-7 px-2 text-xs"
                    onClick={() => onMark(d.medicineId, d.scheduledTime)}
                  >
                    Taken
                  </Button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </Card>
  );
}
