"use client";

import { useState } from "react";
import { Pill, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useDadCareStore } from "@/lib/dadcare/store";
import {
  DEFAULT_TIMES,
  FREQUENCIES,
  MEDICINE_TYPES,
  type Frequency,
  type Medicine,
  type MedicineType,
} from "@/lib/dadcare/types";
import { MedicineTypeIcon } from "@/components/dadcare/shared/medicine-ui";

interface MedicineFormDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing?: Medicine | null;
}

export function MedicineFormDialog({
  open,
  onOpenChange,
  editing,
}: MedicineFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg scrollbar-dadcare">
        {/* Radix unmounts DialogContent when closed, so the body re-mounts fresh
            each time the dialog opens — lazy initializers read `editing`. */}
        {open && (
          <MedicineFormBody
            editing={editing ?? null}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MedicineFormBody({
  editing,
  onClose,
}: {
  editing: Medicine | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const addMedicine = useDadCareStore((s) => s.addMedicine);
  const updateMedicine = useDadCareStore((s) => s.updateMedicine);

  const [name, setName] = useState(editing?.name ?? "");
  const [dosage, setDosage] = useState(editing?.dosage ?? "");
  const [type, setType] = useState<MedicineType>(editing?.type ?? "Tablet");
  const [frequency, setFrequency] = useState<Frequency>(
    editing?.frequency ?? "Once Daily",
  );
  const [times, setTimes] = useState<string[]>(
    editing && editing.times.length
      ? editing.times
      : DEFAULT_TIMES[editing?.frequency ?? "Once Daily"],
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleFrequencyChange(f: Frequency) {
    setFrequency(f);
    setTimes(DEFAULT_TIMES[f]);
  }

  function updateTime(idx: number, value: string) {
    setTimes((prev) => prev.map((t, i) => (i === idx ? value : t)));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Medicine name is required.";
    if (!dosage.trim()) e.dosage = "Dosage is required.";
    const validTimes = times.every((t) => /^\d{2}:\d{2}$/.test(t));
    if (!validTimes) e.times = "Please set valid reminder times.";
    if (validTimes && new Set(times).size !== times.length) {
      e.times = "Reminder times must be unique.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) {
      toast({
        title: "Please check the form",
        description: "Some required fields are missing or invalid.",
        variant: "destructive",
      });
      return;
    }
    const payload = { name, dosage, type, frequency, times, notes };
    if (editing) {
      updateMedicine(editing.id, payload);
      toast({ title: "Medicine updated", description: `${name} has been updated.` });
    } else {
      addMedicine(payload);
      toast({ title: "Medicine added 🎉", description: `${name} is now being tracked.` });
    }
    onClose();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
            <Pill className="h-4 w-4" />
          </span>
          {editing ? "Edit Medicine" : "Add Medicine"}
        </DialogTitle>
        <DialogDescription>
          {editing
            ? "Update the details for this medicine reminder."
            : "Fill in the details to set up a new medicine reminder."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Medicine Name" error={errors.name} required>
          <Input
            placeholder="e.g. Metformin"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Dosage" error={errors.dosage} required>
            <Input
              placeholder="e.g. 500 mg"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
            />
          </FormField>

          <FormField label="Medicine Type" required>
            <Select value={type} onValueChange={(v) => setType(v as MedicineType)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {MEDICINE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    <span className="flex items-center gap-2">
                      <MedicineTypeIcon type={t} className="h-4 w-4" />
                      {t}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <FormField label="Frequency" required>
          <Select
            value={frequency}
            onValueChange={(v) => handleFrequencyChange(v as Frequency)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select frequency" />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCIES.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField label="Reminder Time(s)" error={errors.times} required>
          <div className="space-y-2">
            {times.map((t, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-lg border border-border bg-background/50 px-3 py-2"
              >
                <span className="grid h-7 w-7 place-items-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                  {i + 1}
                </span>
                <input
                  type="time"
                  value={t}
                  onChange={(e) => updateTime(i, e.target.value)}
                  className="flex-1 rounded-md border border-input bg-transparent px-3 py-1.5 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </div>
            ))}
          </div>
        </FormField>

        <FormField label="Notes" hint="Optional">
          <Textarea
            placeholder="e.g. Take after meals, store in fridge…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
          />
        </FormField>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            <X className="h-4 w-4" />
            Cancel
          </Button>
          <Button type="submit">
            <Save className="h-4 w-4" />
            {editing ? "Save Changes" : "Add Medicine"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

function FormField({
  label,
  children,
  error,
  hint,
  required,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
    </div>
  );
}
