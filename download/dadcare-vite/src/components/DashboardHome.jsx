import React, { useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Pill,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Clock,
  Plus,
  Calendar,
  Droplets,
  Footprints,
  Heart,
  Sun,
  Moon,
  Apple,
  Stethoscope,
  Brain,
  Wind,
  Sparkles,
  PartyPopper,
  ClipboardList,
} from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import {
  todayKey,
  formatTime12,
  formatDateLong,
  cn,
  timeToMinutes,
} from "@/lib/utils";
import {
  buildDoseLog,
  computeDailyStats,
  lastNDays,
} from "@/lib/dose-log";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Progress from "@/components/ui/Progress";
import { StatusBadge, MedicineTypeIcon } from "@/components/MedicineUI";
import useClock from "@/hooks/useClock";
import healthTips from "@/lib/health-tips";

// ── Health tip icon mapping ──────────────────────────────────────
const TIP_ICON_MAP = {
  droplets: Droplets,
  footprints: Footprints,
  heart: Heart,
  sun: Sun,
  moon: Moon,
  apple: Apple,
  stethoscope: Stethoscope,
  brain: Brain,
  pill: Pill,
  wind: Wind,
};

// ── Animation variants ───────────────────────────────────────────
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

// ── HealthTipsCard ────────────────────────────────────────────────
function HealthTipsCard() {
  const tipIndex = useMemo(() => {
    const today = new Date();
    return today.getDate() % healthTips.length;
  }, []);

  const tip = healthTips[tipIndex];
  const TipIcon = TIP_ICON_MAP[tip.icon] || Sparkles;

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <Heart className="h-4 w-4 text-rose-500" />
        <h3 className="text-sm font-semibold text-foreground">
          Daily Health Tip
        </h3>
      </div>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/10 to-pink-500/10 text-rose-500">
          <TipIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{tip.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {tip.content}
          </p>
        </div>
      </div>
    </Card>
  );
}

// ── StatCard ─────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, color, progressValue }) {
  return (
    <Card className="p-5 transition-all duration-200 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl",
            color === "primary" && "bg-indigo-500/10 text-indigo-500",
            color === "emerald" && "bg-emerald-500/10 text-emerald-500",
            color === "rose" && "bg-rose-500/10 text-rose-500",
            color === "violet" && "bg-violet-500/10 text-violet-500"
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        {progressValue !== undefined && (
          <span className="text-xs font-semibold text-violet-500">
            {progressValue}%
          </span>
        )}
      </div>
      <div className="mt-3">
        <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      {progressValue !== undefined && (
        <Progress value={progressValue} className="mt-2" />
      )}
    </Card>
  );
}

// ── WeeklyBarChart ────────────────────────────────────────────────
function WeeklyBarChart({ weeklyData }) {
  const avgPct = useMemo(() => {
    if (!weeklyData || weeklyData.length === 0) return 0;
    const sum = weeklyData.reduce((acc, d) => acc + d.pct, 0);
    return Math.round(sum / weeklyData.length);
  }, [weeklyData]);

  const dayLabels = useMemo(() => {
    const labels = [];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(dayNames[d.getDay()]);
    }
    return labels;
  }, []);

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-violet-500" />
          <h3 className="text-sm font-semibold text-foreground">
            Weekly Adherence
          </h3>
        </div>
        <Badge variant="secondary" className="text-xs">
          Avg: {avgPct}%
        </Badge>
      </div>

      {/* Bar chart */}
      <div className="flex items-end gap-2 h-32">
        {weeklyData.map((day, idx) => {
          const barHeight = day.total === 0 ? 0 : Math.max(4, (day.pct / 100) * 100);
          const isToday = idx === weeklyData.length - 1;

          return (
            <div key={idx} className="flex flex-1 flex-col items-center gap-1">
              {/* Tooltip / percentage label */}
              <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
                {day.total > 0 ? `${day.pct}%` : "-"}
              </span>

              {/* Bar */}
              <div className="relative w-full flex items-end justify-center" style={{ height: "88px" }}>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${barHeight}%` }}
                  transition={{ duration: 0.6, delay: idx * 0.05, ease: "easeOut" }}
                  className={cn(
                    "w-full max-w-[28px] rounded-t-md transition-colors",
                    isToday
                      ? "bg-gradient-to-t from-indigo-500 to-violet-500"
                      : day.pct >= 80
                      ? "bg-gradient-to-t from-emerald-400 to-emerald-300"
                      : day.pct >= 50
                      ? "bg-gradient-to-t from-amber-400 to-amber-300"
                      : day.pct > 0
                      ? "bg-gradient-to-t from-rose-400 to-rose-300"
                      : "bg-muted"
                  )}
                  style={{ minHeight: day.total > 0 ? "4px" : "2px" }}
                />
              </div>

              {/* Day label */}
              <span
                className={cn(
                  "text-[10px] font-medium",
                  isToday ? "text-indigo-500 font-semibold" : "text-muted-foreground"
                )}
              >
                {dayLabels[idx]}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ── TodayProgressCard ───────────────────────────────────────────
function TodayProgressCard({ stats }) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <ClipboardList className="h-4 w-4 text-indigo-500" />
        <h3 className="text-sm font-semibold text-foreground">
          Today&apos;s Progress
        </h3>
      </div>

      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-2xl font-bold text-foreground tabular-nums">
            {stats.completion}%
          </span>
          <span className="text-xs text-muted-foreground">
            {stats.taken}/{stats.total} doses
          </span>
        </div>
        <Progress value={stats.completion} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-center">
          <p className="text-lg font-bold text-emerald-500 tabular-nums">
            {stats.taken}
          </p>
          <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            Taken
          </p>
        </div>
        <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-center">
          <p className="text-lg font-bold text-amber-500 tabular-nums">
            {stats.pending}
          </p>
          <p className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
            Pending
          </p>
        </div>
        <div className="rounded-lg bg-rose-500/10 px-3 py-2 text-center">
          <p className="text-lg font-bold text-rose-500 tabular-nums">
            {stats.missed}
          </p>
          <p className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
            Missed
          </p>
        </div>
      </div>
    </Card>
  );
}

// ── DoseRow ─────────────────────────────────────────────────────
function DoseRow({ dose, onMarkTaken }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-all duration-200 hover:shadow-sm">
      {/* Time icon */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
        <Clock className="h-5 w-5" />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <MedicineTypeIcon type={dose.type} className="h-3.5 w-3.5" />
          <span className="text-sm font-medium text-foreground truncate">
            {dose.medicineName}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          <span>{dose.dosage}</span>
          <span className="text-border">·</span>
          <span className="tabular-nums">{formatTime12(dose.scheduledTime)}</span>
        </div>
      </div>

      {/* Status + Action */}
      <div className="flex items-center gap-2 shrink-0">
        <StatusBadge status={dose.status} />
        {dose.status === "Pending" && (
          <Button
            size="sm"
            onClick={() => onMarkTaken?.(dose.medicineId, dose.scheduledTime, dose.date)}
            className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm hover:from-indigo-600 hover:to-violet-600 transition-all"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mark Taken</span>
          </Button>
        )}
        {dose.status === "Missed" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMarkTaken?.(dose.medicineId, dose.scheduledTime, dose.date)}
            className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:text-rose-400 dark:border-rose-800 dark:hover:bg-rose-950/50"
          >
            Take Now
          </Button>
        )}
      </div>
    </div>
  );
}

// ── Main DashboardHome ─────────────────────────────────────────
export default function DashboardHome({ onNavigate, onAddMedicine }) {
  const { timeStr } = useClock();

  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);
  const currentUser = useDadCareStore((s) => s.currentUser);

  const today = todayKey();
  const todayFormatted = formatDateLong(today);

  // ── Daily stats ───────────────────────────────────────────────
  const stats = useMemo(
    () => computeDailyStats(medicines, history),
    [medicines, history]
  );

  // ── Today's dose log (pending first, then missed, then taken) ──
  const todayDoses = useMemo(() => {
    const log = buildDoseLog(medicines, history, [today]);
    // Sort: Pending first (by time), then Missed (by time), then Taken (by time)
    const statusOrder = { Pending: 0, Missed: 1, Taken: 2 };
    return log.sort((a, b) => {
      const so = statusOrder[a.status] - statusOrder[b.status];
      if (so !== 0) return so;
      return timeToMinutes(a.scheduledTime) - timeToMinutes(b.scheduledTime);
    });
  }, [medicines, history, today]);

  const upcomingDoses = useMemo(
    () => todayDoses.filter((d) => d.status === "Pending"),
    [todayDoses]
  );

  const missedDoses = useMemo(
    () => todayDoses.filter((d) => d.status === "Missed"),
    [todayDoses]
  );

  // ── Weekly data for adherence chart ────────────────────────────
  const weeklyData = useMemo(() => {
    const days = lastNDays(7);
    return days.map((day) => {
      const dayLog = buildDoseLog(medicines, history, [day]);
      const total = dayLog.length;
      const taken = dayLog.filter((d) => d.status === "Taken").length;
      const pct = total > 0 ? Math.round((taken / total) * 100) : 0;
      return { date: day, total, taken, pct };
    });
  }, [medicines, history]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleMarkTaken = useCallback(
    (medicineId, scheduledTime, date) => {
      markTaken(medicineId, scheduledTime, date);
    },
    [markTaken]
  );

  const userName = currentUser?.name || "Dad";
  const hasNoMedicines = medicines.length === 0;

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-6"
    >
      {/* ── Welcome Card ────────────────────────────────────────── */}
      <motion.div variants={fadeUp}>
        <Card className="relative overflow-hidden bg-gradient-to-r from-indigo-500 to-violet-500 border-0 p-6 text-white shadow-xl shadow-indigo-500/20 sm:p-8">
          {/* Decorative circles */}
          <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-white/5" />

          <div className="relative z-10">
            <p className="text-sm font-medium text-white/80">{todayFormatted}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              Welcome {userName} ❤️
            </h1>
            <p className="mt-2 max-w-lg text-sm text-white/80">
              {hasNoMedicines
                ? "Let's set up your first medicine to get started with smart reminders."
                : stats.pending > 0
                ? `You have ${stats.pending} dose${stats.pending > 1 ? "s" : ""} remaining today. Stay on track!`
                : stats.missed > 0
                ? `You missed ${stats.missed} dose${stats.missed > 1 ? "s" : ""} today. You can still take them!`
                : "All done for today! Great job keeping up with your health."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                <Clock className="h-4 w-4" />
                <span className="text-sm font-semibold tabular-nums">{timeStr}</span>
              </div>
              <Button
                onClick={onAddMedicine}
                size="sm"
                className="bg-white text-indigo-600 shadow-md hover:bg-white/90 hover:text-indigo-700 transition-all font-semibold"
              >
                <Plus className="h-4 w-4" />
                Add Medicine
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* ── Statistics Cards ─────────────────────────────────────── */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          icon={Pill}
          label="Total Medicines"
          value={medicines.length}
          color="primary"
        />
        <StatCard
          icon={CheckCircle2}
          label="Taken Today"
          value={stats.taken}
          color="emerald"
        />
        <StatCard
          icon={AlertTriangle}
          label="Missed Today"
          value={stats.missed}
          color="rose"
        />
        <StatCard
          icon={TrendingUp}
          label="Completion"
          value={stats.completion + "%"}
          color="violet"
          progressValue={stats.completion}
        />
      </motion.div>

      {/* ── Main Grid ────────────────────────────────────────────── */}
      <motion.div
        variants={fadeUp}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        {/* Left column (2 cols) */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Upcoming Medicines */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-semibold text-foreground">
                  Upcoming Medicines
                </h3>
              </div>
              {upcomingDoses.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {upcomingDoses.length} pending
                </Badge>
              )}
            </div>

            {upcomingDoses.length > 0 ? (
              <div className="flex flex-col gap-2">
                {upcomingDoses.map((dose) => (
                  <DoseRow
                    key={dose.id}
                    dose={dose}
                    onMarkTaken={handleMarkTaken}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                {hasNoMedicines ? (
                  <>
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-500/10">
                      <Pill className="h-7 w-7 text-indigo-500" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      No medicines yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Add your first medicine to start tracking doses.
                    </p>
                    <Button
                      onClick={onAddMedicine}
                      size="sm"
                      className="mt-4 bg-gradient-to-r from-indigo-500 to-violet-500 text-white"
                    >
                      <Plus className="h-4 w-4" />
                      Add Medicine
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
                      <PartyPopper className="h-7 w-7 text-emerald-500" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      All caught up! 🎉
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      No pending doses. Check back later for upcoming ones.
                    </p>
                  </>
                )}
              </div>
            )}
          </Card>

          {/* Missed Medicines */}
          {missedDoses.length > 0 && (
            <motion.div variants={fadeUp}>
              <Card className="border-rose-200/50 bg-rose-50/50 dark:border-rose-800/50 dark:bg-rose-950/20 p-5">
                <div className="mb-4 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                  <h3 className="text-sm font-semibold text-foreground">
                    Missed Medicines
                  </h3>
                  <Badge variant="destructive" className="text-xs">
                    {missedDoses.length}
                  </Badge>
                </div>

                <div className="flex flex-col gap-2">
                  {missedDoses.map((dose) => (
                    <DoseRow
                      key={dose.id}
                      dose={dose}
                      onMarkTaken={handleMarkTaken}
                    />
                  ))}
                </div>

                <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">
                  These doses were scheduled earlier today. You can still mark them as taken.
                </p>
              </Card>
            </motion.div>
          )}
        </div>

        {/* Right column (1 col) */}
        <div className="flex flex-col gap-6">
          {/* Today's Progress */}
          <TodayProgressCard stats={stats} />

          {/* Weekly Adherence */}
          <WeeklyBarChart weeklyData={weeklyData} />

          {/* Health Tips */}
          <HealthTipsCard />
        </div>
      </motion.div>
    </motion.div>
  );
}
