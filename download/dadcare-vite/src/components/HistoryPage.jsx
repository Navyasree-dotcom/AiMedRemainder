import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { History } from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import {
  todayKey,
  formatTime12,
  formatDateLong,
  cn,
} from "@/lib/utils";
import { buildDoseLog, lastNDays } from "@/lib/dose-log";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Progress from "@/components/ui/Progress";
import ScrollArea from "@/components/ui/ScrollArea";
import Tabs from "@/components/ui/Tabs";
import { StatusBadge } from "@/components/MedicineUI";

const TAB_OPTIONS = [
  { id: "7", label: "7 Days" },
  { id: "14", label: "14 Days" },
  { id: "30", label: "30 Days" },
];

function getDayColor(taken, total, missed) {
  if (total === 0) return "text-muted-foreground";
  if (missed > 0) return "text-rose-500";
  if (taken === total) return "text-emerald-500";
  return "text-amber-500";
}

function getDayBorder(taken, total, missed) {
  if (total === 0) return "";
  if (missed > 0) return "border-rose-200 dark:border-rose-800/50";
  if (taken === total) return "border-emerald-200 dark:border-emerald-800/50";
  return "border-amber-200 dark:border-amber-800/50";
}

function getProgressColor(taken, total, missed) {
  if (total === 0) return "from-gray-400 to-gray-400";
  if (missed > 0) return "from-rose-500 to-rose-400";
  if (taken === total) return "from-emerald-500 to-emerald-400";
  return "from-amber-500 to-amber-400";
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const dayVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: "easeOut" },
  },
};

export default function HistoryPage() {
  const hydrated = useHydrated();
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);

  const [activeTab, setActiveTab] = useState("7");

  const dayCount = parseInt(activeTab, 10);
  const dates = useMemo(() => lastNDays(dayCount), [dayCount]);

  const allDoses = useMemo(() => {
    if (!medicines || medicines.length === 0) return [];
    return buildDoseLog(medicines, history, dates);
  }, [medicines, history, dates]);

  // Group doses by date (reversed so newest first)
  const groupedByDate = useMemo(() => {
    const groups = {};
    for (let i = 0; i < allDoses.length; i++) {
      const dose = allDoses[i];
      if (!groups[dose.date]) {
        groups[dose.date] = {
          date: dose.date,
          doses: [],
        };
      }
      groups[dose.date].doses.push(dose);
    }

    // Compute stats for each day
    const days = Object.values(groups);
    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      day.total = day.doses.length;
      day.taken = day.doses.filter((d) => d.status === "Taken").length;
      day.missed = day.doses.filter((d) => d.status === "Missed").length;
      day.pending = day.doses.filter((d) => d.status === "Pending").length;
      day.completion = day.total > 0 ? Math.round((day.taken / day.total) * 100) : 0;
    }

    // Sort newest first
    days.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));

    return days;
  }, [allDoses]);

  const hasHistory = allDoses.length > 0;

  if (!hydrated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading history...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dose History</h1>
      </div>

      {/* Tab Selector */}
      <Tabs
        tabs={TAB_OPTIONS}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* Empty State */}
      {!hasHistory && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center justify-center py-16 px-4 text-center"
        >
          <div className="rounded-2xl bg-muted p-4 mb-4">
            <History className="h-10 w-10 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No dose history yet</h3>
          <p className="text-sm text-muted-foreground max-w-[280px]">
            As you take your medicines, your dose history will appear here.
          </p>
        </motion.div>
      )}

      {/* History List */}
      {hasHistory && (
        <ScrollArea className="max-h-[calc(100vh-240px)]">
          <motion.div
            className="flex flex-col gap-4 pr-1"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            <AnimatePresence mode="popLayout">
              {groupedByDate.map((day) => (
                <motion.div
                  key={day.date}
                  variants={dayVariants}
                  layout
                >
                  <Card className={cn("p-4", getDayBorder(day.taken, day.total, day.missed))}>
                    {/* Day Header */}
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <h3
                          className={cn(
                            "text-sm font-semibold",
                            getDayColor(day.taken, day.total, day.missed)
                          )}
                        >
                          {formatDateLong(day.date)}
                        </h3>
                        {day.date === todayKey() && (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">
                            Today
                          </Badge>
                        )}
                      </div>
                      <span
                        className={cn(
                          "text-sm font-medium",
                          getDayColor(day.taken, day.total, day.missed)
                        )}
                      >
                        {day.taken}/{day.total} taken
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-3">
                      <Progress
                        value={day.completion}
                        className={cn(
                          "h-2",
                          day.missed > 0 && "[&>div]:bg-gradient-to-r [&>div]:from-rose-500 [&>div]:to-rose-400",
                          day.missed === 0 && day.taken === day.total && "[&>div]:bg-gradient-to-r [&>div]:from-emerald-500 [&>div]:to-emerald-400",
                          day.missed === 0 && day.taken < day.total && day.taken > 0 && "[&>div]:bg-gradient-to-r [&>div]:from-amber-500 [&>div]:to-amber-400"
                        )}
                      />
                    </div>

                    {/* Dose List */}
                    <div className="flex flex-col gap-1.5">
                      {day.doses.map((dose) => (
                        <div
                          key={dose.id}
                          className="flex items-center gap-3 py-1.5 px-2 rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium truncate">
                                {dose.medicineName}
                              </span>
                              {dose.dosage && (
                                <span className="text-xs text-muted-foreground shrink-0">
                                  {dose.dosage}
                                </span>
                              )}
                            </div>
                          </div>

                          <span className="text-xs text-muted-foreground shrink-0 w-20 text-right">
                            {formatTime12(dose.scheduledTime)}
                          </span>

                          {dose.status === "Taken" && dose.timeTaken && (
                            <span className="text-xs text-muted-foreground shrink-0 w-20 text-right hidden sm:block">
                              {formatTime12(dose.timeTaken)}
                            </span>
                          )}

                          <div className="shrink-0">
                            <StatusBadge status={dose.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </ScrollArea>
      )}
    </div>
  );
}