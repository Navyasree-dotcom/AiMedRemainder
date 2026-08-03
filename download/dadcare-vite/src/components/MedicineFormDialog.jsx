import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Clock, Plus } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/Dialog";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Label from "@/components/ui/Label";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { MEDICINE_TYPES, FREQUENCIES, DEFAULT_TIMES } from "@/lib/types";

const FREQUENCY_TIME_COUNT = {
  "Once Daily": 1,
  "Twice Daily": 2,
  "Three Times Daily": 3,
};

export default function MedicineFormDialog({
  open,
  onOpenChange,
  medicine,
  onSave,
}) {
  const { toast } = useToast();
  const nameRef = useRef(null);

  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [type, setType] = useState("Tablet");
  const [frequency, setFrequency] = useState("Once Daily");
  const [times, setTimes] = useState(["09:00"]);
  const [notes, setNotes] = useState("");
  const [nameError, setNameError] = useState("");

  const isEditing = Boolean(medicine);

  useEffect(() => {
    if (!open) return;

    if (medicine) {
      setName(medicine.name || "");
      setDosage(medicine.dosage || "");
      setType(medicine.type || "Tablet");
      setFrequency(medicine.frequency || "Once Daily");
      setTimes(medicine.times ? [...medicine.times] : ["09:00"]);
      setNotes(medicine.notes || "");
    } else {
      setName("");
      setDosage("");
      setType("Tablet");
      setFrequency("Once Daily");
      setTimes(["09:00"]);
      setNotes("");
    }

    setNameError("");

    setTimeout(() => {
      nameRef.current?.focus();
    }, 200);
  }, [open, medicine]);

  function handleFrequencyChange(newFrequency) {
    setFrequency(newFrequency);
    const defaultTimes = DEFAULT_TIMES[newFrequency] || ["09:00"];
    setTimes([...defaultTimes]);
  }

  function handleTimeChange(index, value) {
    setTimes((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  }

  function addTimeSlot() {
    setTimes((prev) => [...prev, "12:00"]);
  }

  function removeTimeSlot(index) {
    setTimes((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleSave() {
    const trimmedName = name.trim();

    if (!trimmedName) {
      setNameError("Medicine name is required.");
      nameRef.current?.focus();
      return;
    }

    setNameError("");

    const sortedTimes = [...times].sort((a, b) => {
      const [ah, am] = a.split(":").map(Number);
      const [bh, bm] = b.split(":").map(Number);
      return ah * 60 + am - (bh * 60 + bm);
    });

    onSave({
      name: trimmedName,
      dosage: dosage.trim(),
      type,
      frequency,
      times: sortedTimes,
      notes: notes.trim(),
    });

    toast({
      title: isEditing ? "Medicine Updated" : "Medicine Added",
      description: `${trimmedName} has been ${isEditing ? "updated" : "added"} successfully.`,
    });

    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>
          {isEditing ? "Edit Medicine" : "Add Medicine"}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Update the details for this medicine."
            : "Add a new medicine to track."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        {/* Medicine Name */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="med-name">
            Medicine Name <span className="text-rose-500">*</span>
          </Label>
          <Input
            ref={nameRef}
            id="med-name"
            placeholder="e.g., Metformin"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError("");
            }}
          />
          <AnimatePresence>
            {nameError && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-xs text-rose-500"
              >
                {nameError}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Dosage */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="med-dosage">Dosage</Label>
          <Input
            id="med-dosage"
            placeholder="500 mg"
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
          />
        </div>

        {/* Type */}
        <Select
          label="Type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {MEDICINE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>

        {/* Frequency */}
        <Select
          label="Frequency"
          value={frequency}
          onChange={(e) => handleFrequencyChange(e.target.value)}
        >
          {FREQUENCIES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Select>

        {/* Reminder Times */}
        <div className="flex flex-col gap-2">
          <Label>Reminder Times</Label>
          <AnimatePresence initial={false}>
            {times.map((time, index) => (
              <motion.div
                key={`${index}-${time}`}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 overflow-hidden"
              >
                <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => handleTimeChange(index, e.target.value)}
                  className="flex h-10 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent"
                />
                {times.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeTimeSlot(index)}
                    aria-label="Remove time"
                    className="shrink-0 h-10 w-10 text-muted-foreground hover:text-rose-500"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addTimeSlot}
            className="mt-1 w-fit"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Time
          </Button>
        </div>

        {/* Notes */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="med-notes">Notes</Label>
          <textarea
            id="med-notes"
            placeholder="Any additional notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="flex w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent resize-none"
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button onClick={handleSave}>
          {isEditing ? "Save Changes" : "Add Medicine"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}