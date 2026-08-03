import React, { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, CalendarCheck, Pill } from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import {
  todayKey,
  formatTime12,
  formatDateLong,
  cn,
  fromDateKey,
  toDateKey,
} from "@/lib/utils";
import { buildDoseLog } from "@/lib/dose-log";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { MedicineTypeIcon, StatusBadge } from "@/components/MedicineUI";

function addDays(dateKey, days) {
  const date = fromDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.05, duration: 0.3, ease: "easeOut" },
  }),
};

export default function DailyTracker() {
  const hydrated = useHydrated();
  const medicines = useDadCareStore((s) => s.medicines);
  const history = useDadCareStore((s) => s.history);
  const markTaken = useDadCareStore((s) => s.markTaken);
  const unmarkTaken = useDadCareStore((s) => s.unmarkTaken);
  const { toast } = useToast();

  const today = todayKey();
  const [selectedDate, setSelectedDate] = useState(today);

  const isToday = selectedDate === today;

  const goToPrevDay = useCallback(() => {
    setSelectedDate((prev) => addDays(prev, -1));
  }, []);

  const goToNextDay = useCallback(() => {
    setSelectedDate((prev) => addDays(prev, 1));
  }, []);

  const goToToday = useCallback(() => {
    setSelectedDate(today);
  }, [today]);

  const doseLog = useMemo(() => {
    if (!medicines || medicines.length === 0) return [];
    return buildDoseLog(medicines, history, [selectedDate]);
  }, [medicines, history, selectedDate]);

  // Group dose log by medicine
  const groupedByMedicine = useMemo(() => {
    const groups = {};
    for (let i = 0; i < doseLog.length; i++) {
      const dose = doseLog[i];
      if (!groups[dose.medicineId]) {
        groups[dose.medicineId] = {
          medicineId: dose.medicineId,
          name: dose.medicineName,
          dosage: dose.dosage,
          type: dose.type,
          doses: [],
        };
      }
      groups[dose.medicineId].doses.push(dose);
    }
    return Object.values(groups);
  }, [doseLog]);

  const handleMarkTaken = useCallback(
    (medicineId, scheduledTime) => {
      markTaken(medicineId, scheduledTime, selectedDate);
      toast({
        title: "Dose Marked as Taken",
        description: "Great job staying on track!",
      });
    },
    [markTaken, selectedDate, toast]
  );

  const handleUndo = useCallback(
    (medicineId, scheduledTime) => {
      unmarkTaken(medicineId, scheduledTime, selectedDate);
      toast({
        title: "Dose Unmarked",
        description: "The dose has been unmarked.",
      });
    },
    [unmarkTaken, selectedDate, toast]
  );

  if (!hydrated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading tracker...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Daily Tracker</h1>
      </div>

      {/* Date Navigation */}
      <Card className="p-3">
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={goToPrevDay}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>

          <div className="flex flex-col items-center flex-1 min-w-0">
            <span className="text-sm font-semibold truncate">
              {formatDateLong(selectedDate)}
            </span>
            {isToday && (
              <span className="text-xs text-indigo-500 font-medium">Today</span>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={goToNextDay}
            aria-label="Next day"
            className={cn(isToday && "opacity-40 pointer-events-none")}
            disabled={isToday}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {!isToday && (
          <div className="flex justify-center mt-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              <CalendarCheck className="h-3.5 w-3.5" />
              Today
            </Button>
          </div>
        )}
      </Card>

      {/* Empty State */}
      {medicines.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center justify-center py-16 px-4 text-center"
        >
          <div className="rounded-2xl bg-muted p-4 mb-4">
            <Pill className="h-10 w-10 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No medicines to track</h3>
          <p className="text-sm text-muted-foreground max-w-[280px]">
            Add medicines first, then you can track your daily doses here.
          </p>
        </motion.div>
      )}

      {/* Medicine Cards */}
      {groupedByMedicine.length > 0 && (
        <motion.div
          className="flex flex-col gap-3"
          initial="hidden"
          animate="visible"
        >
          <AnimatePresence mode="popLayout">
            {groupedByMedicine.map((group, groupIndex) => (
              <motion.div
                key={group.medicineId}
                custom={groupIndex}
                variants={cardVariants}
                initial="hidden"
                animate="visible"
                layout
              >
                <Card className="p-4">
                  {/* Medicine Header */}
                  <div className="flex items-center gap-2 mb-3">
                    <MedicineTypeIcon type={group.type} />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm leading-tight">
                        {group.name}
                      </h3>
                      {group.dosage && (
                        <p className="text-xs text-muted-foreground">
                          {group.dosage}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Dose Rows */}
                  <div className="flex flex-col gap-2">
                    {group.doses.map((dose) => (
                      <div
                        key={dose.id}
                        className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2.5"
                      >
                        {/* Time */}
                        <span className="text-sm font-medium w-20 shrink-0">
                          {formatTime12(dose.scheduledTime)}
                        </span>

                        {/* Status & Actions */}
                        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                          <StatusBadge status={dose.status} />

                          {dose.status === "Taken" && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground hidden sm:inline">
                                Taken at {formatTime12(dose.timeTaken)}
                              </span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleUndo(dose.medicineId, dose.scheduledTime)
                                }
                                className="text-xs text-muted-foreground h-7 px-2"
                              >
                                Undo
                              </Button>
                            </div>
                          )}

                          {dose.status === "Pending" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                handleMarkTaken(dose.medicineId, dose.scheduledTime)
                              }
                              className="h-7 text-xs"
                            >
                              Mark Taken
                            </Button>
                          )}

                          {dose.status === "Missed" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                handleMarkTaken(dose.medicineId, dose.scheduledTime)
                              }
                              className="h-7 text-xs border-rose-300 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            >
                              Take Now
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* No doses for selected date (but medicines exist) */}
      {medicines.length > 0 && groupedByMedicine.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-12 text-center"
        >
          <CalendarCheck className="h-8 w-8 text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            No doses scheduled for this date.
          </p>
        </motion.div>
      )}
    </div>
  );
}