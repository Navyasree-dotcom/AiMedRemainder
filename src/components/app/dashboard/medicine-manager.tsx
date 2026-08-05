"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  RotateCcw,
  Pill,
  Inbox,
  Clock,
  StickyNote,
  CalendarClock,
  Scan,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import type { Medicine } from "@/lib/app/types";
import { buildDoseLog } from "@/lib/app/dose-log";
import { todayKey, formatTime12 } from "@/lib/app/utils";
import {
  MedicineTypeIcon,
  STATUS_META,
} from "@/components/app/shared/medicine-ui";
import { MedicineFormDialog } from "./medicine-form-dialog";
import { ScanPrescriptionDialog } from "./scan-prescription-dialog";
import { cn } from "@/lib/utils";

type Filter = "all" | "taken" | "pending";

export function MedicineManager() {
  const medicines = useAppStore((s) => s.medicines);
  const history = useAppStore((s) => s.history);
  const deleteMedicine = useAppStore((s) => s.deleteMedicine);
  const { toast } = useToast();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  const today = todayKey();
  const todayDoses = useMemo(
    () => buildDoseLog(medicines, history, [today]),
    [medicines, history, today],
  );

  // Per-medicine overall status for today: Taken if all doses taken, else Pending.
  const statusByMedicine = useMemo(() => {
    const map = new Map<string, "Taken" | "Pending">();
    for (const m of medicines) {
      const doses = todayDoses.filter((d) => d.medicineId === m.id);
      if (doses.length === 0) {
        map.set(m.id, "Pending");
      } else {
        map.set(m.id, doses.every((d) => d.status === "Taken") ? "Taken" : "Pending");
      }
    }
    return map;
  }, [medicines, todayDoses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter((m) => {
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.dosage.toLowerCase().includes(q) ||
        m.type.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q);
      const status = statusByMedicine.get(m.id) ?? "Pending";
      const matchesFilter =
        filter === "all" ||
        (filter === "taken" && status === "Taken") ||
        (filter === "pending" && status === "Pending");
      return matchesQuery && matchesFilter;
    });
  }, [medicines, query, filter, statusByMedicine]);

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(m: Medicine) {
    setEditing(m);
    setFormOpen(true);
  }
  function confirmDelete() {
    if (!deleteTarget) return;
    deleteMedicine(deleteTarget.id);
    toast({
      title: "Medicine deleted",
      description: `${deleteTarget.name} has been removed.`,
    });
    setDeleteTarget(null);
  }

  const counts = {
    all: medicines.length,
    taken: medicines.filter((m) => statusByMedicine.get(m.id) === "Taken").length,
    pending: medicines.filter((m) => statusByMedicine.get(m.id) === "Pending").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Medicines</h1>
          <p className="text-sm text-muted-foreground">
            Manage reminders and track each medicine.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setScanOpen(true)} variant="outline" className="gap-1.5">
            <Scan className="h-4 w-4" />
            <span className="hidden sm:inline">Scan Prescription</span>
            <span className="sm:hidden">Scan</span>
          </Button>
          <Button onClick={openAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </div>
      </div>

      {/* Search + filter */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search medicines, dosage, notes…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-1.5 rounded-lg border border-border bg-muted/40 p-1">
            {(["all", "taken", "pending"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-all",
                  filter === f
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f}{" "}
                <span className="ml-1 text-xs text-muted-foreground">
                  ({counts[f]})
                </span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          hasMedicines={medicines.length > 0}
          onAdd={openAdd}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {filtered.map((m) => (
              <MedicineCard
                key={m.id}
                medicine={m}
                status={statusByMedicine.get(m.id) ?? "Pending"}
                onEdit={() => openEdit(m)}
                onDelete={() => setDeleteTarget(m)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <MedicineFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this medicine?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && (
                <>
                  This will permanently remove{" "}
                  <span className="font-semibold text-foreground">
                    {deleteTarget.name}
                  </span>{" "}
                  and all of its dose history. This action cannot be undone.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-rose-500 text-white hover:bg-rose-600"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ScanPrescriptionDialog open={scanOpen} onOpenChange={setScanOpen} />
    </div>
  );
}

function MedicineCard({
  medicine,
  status,
  onEdit,
  onDelete,
}: {
  medicine: Medicine;
  status: "Taken" | "Pending";
  onEdit: () => void;
  onDelete: () => void;
}) {
  const history = useAppStore((s) => s.history);
  const markTaken = useAppStore((s) => s.markTaken);
  const unmarkTaken = useAppStore((s) => s.unmarkTaken);
  const { toast } = useToast();

  const today = todayKey();
  const doses = buildDoseLog([medicine], history, [today]);

  const meta = STATUS_META[status];

  function handleMarkNextTaken() {
    const next = doses.find((d) => d.status !== "Taken");
    if (!next) {
      toast({ title: "All doses taken", description: "Great job today! 🎉" });
      return;
    }
    markTaken(next.medicineId, next.scheduledTime);
    toast({
      title: "Marked as taken ✓",
      description: `${medicine.name} · ${formatTime12(next.scheduledTime)}`,
    });
  }

  function handleUndo(time: string) {
    unmarkTaken(medicine.id, time);
    toast({
      title: "Dose unchecked",
      description: `${medicine.name} · ${formatTime12(time)} reset to pending.`,
    });
  }

  const allTaken = doses.length > 0 && doses.every((d) => d.status === "Taken");

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25 }}
    >
      <Card className="group h-full p-5 transition-all hover:-translate-y-0.5 hover:shadow-glow">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "grid h-12 w-12 place-items-center rounded-2xl",
                status === "Taken"
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "bg-primary/10 text-primary",
              )}
            >
              <MedicineTypeIcon type={medicine.type} className="h-6 w-6" />
            </span>
            <div>
              <h3 className="text-base font-semibold leading-tight">
                {medicine.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                {medicine.dosage} · {medicine.type}
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className={cn("gap-1.5 rounded-full px-2.5 py-0.5", meta.className)}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
            {meta.label}
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <Info icon={CalendarClock} label="Frequency" value={medicine.frequency} />
          <Info
            icon={Clock}
            label="Times"
            value={medicine.times.map(formatTime12).join(", ")}
          />
        </div>

        {medicine.notes && (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">{medicine.notes}</span>
          </div>
        )}

        {/* Per-dose chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {doses.map((d) => {
            const m = STATUS_META[d.status];
            return (
              <span
                key={d.scheduledTime}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  m.className,
                )}
              >
                {formatTime12(d.scheduledTime)}
                {d.status === "Taken" && (
                  <button
                    onClick={() => handleUndo(d.scheduledTime)}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10"
                    aria-label="Undo taken"
                    title="Undo"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button
            onClick={handleMarkNextTaken}
            disabled={allTaken}
            className="flex-1 gap-1.5"
            variant={allTaken ? "secondary" : "default"}
          >
            <Check className="h-4 w-4" />
            {allTaken ? "All Taken" : "Mark as Taken"}
          </Button>
          <Button variant="outline" size="icon" onClick={onEdit} aria-label="Edit">
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={onDelete}
            aria-label="Delete"
            className="text-rose-500 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="truncate font-medium">{value}</p>
      </div>
    </div>
  );
}

function EmptyState({
  hasMedicines,
  onAdd,
}: {
  hasMedicines: boolean;
  onAdd: () => void;
}) {
  return (
    <Card className="flex flex-col items-center justify-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-primary/10 text-primary">
        {hasMedicines ? <Search className="h-8 w-8" /> : <Inbox className="h-8 w-8" />}
      </span>
      <h3 className="mt-4 text-lg font-semibold">
        {hasMedicines ? "No matches found" : "No medicines yet"}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {hasMedicines
          ? "Try adjusting your search or filter to find what you're looking for."
          : "Add your first medicine reminder to start tracking doses."}
      </p>
      {!hasMedicines && (
        <Button onClick={onAdd} className="mt-5">
          <Plus className="h-4 w-4" />
          Add Medicine
        </Button>
      )}
    </Card>
  );
}
