import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, Pill } from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import { formatTime12 } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import AlertDialog from "@/components/ui/AlertDialog";
import { useToast } from "@/components/ui/Toast";
import { MedicineTypeIcon } from "@/components/MedicineUI";
import MedicineFormDialog from "@/components/MedicineFormDialog";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.2 },
  },
};

export default function MedicineManager() {
  const hydrated = useHydrated();
  const medicines = useDadCareStore((s) => s.medicines);
  const addMedicine = useDadCareStore((s) => s.addMedicine);
  const updateMedicine = useDadCareStore((s) => s.updateMedicine);
  const deleteMedicine = useDadCareStore((s) => s.deleteMedicine);
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleAdd = useCallback(() => {
    setEditingMedicine(null);
    setDialogOpen(true);
  }, []);

  const handleEdit = useCallback((med) => {
    setEditingMedicine(med);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(
    (med) => {
      setDeleteTarget(med);
    },
    []
  );

  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    deleteMedicine(deleteTarget.id);
    toast({
      title: "Medicine Deleted",
      description: `${deleteTarget.name} has been removed.`,
      variant: "destructive",
    });
    setDeleteTarget(null);
  }, [deleteTarget, deleteMedicine, toast]);

  const handleSave = useCallback(
    (data) => {
      if (editingMedicine) {
        updateMedicine(editingMedicine.id, data);
      } else {
        addMedicine(data);
      }
    },
    [editingMedicine, updateMedicine, addMedicine]
  );

  if (!hydrated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading medicines...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Medicines</h1>
        <Button onClick={handleAdd}>
          <Plus className="h-4 w-4" />
          Add Medicine
        </Button>
      </div>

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
          <h3 className="text-lg font-semibold mb-1">No medicines added yet</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-[280px]">
            Start tracking medicines by adding your first one. You&apos;ll get reminders at the right times.
          </p>
          <Button onClick={handleAdd}>
            <Plus className="h-4 w-4" />
            Add Your First Medicine
          </Button>
        </motion.div>
      )}

      {/* Medicine List */}
      {medicines.length > 0 && (
        <motion.div
          className="flex flex-col gap-3"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <AnimatePresence mode="popLayout">
            {medicines.map((med) => (
              <motion.div
                key={med.id}
                variants={itemVariants}
                layout
                exit="exit"
              >
                <Card className="p-4">
                  <div className="flex items-start gap-3">
                    {/* Left Content */}
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        <MedicineTypeIcon type={med.type} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm leading-tight">
                            {med.name}
                          </h3>
                          <Badge variant="secondary">{med.type}</Badge>
                        </div>
                        {med.dosage && (
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {med.dosage}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {med.frequency}
                        </p>

                        {/* Times */}
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {(med.times || []).map((time, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {formatTime12(time)}
                            </Badge>
                          ))}
                        </div>

                        {/* Notes */}
                        {med.notes && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                            {med.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(med)}
                        aria-label={`Edit ${med.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(med)}
                        aria-label={`Delete ${med.name}`}
                        className="text-muted-foreground hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Medicine"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? All dose history for this medicine will also be removed. This action cannot be undone.`}
        onConfirm={confirmDelete}
        confirmText="Delete"
        cancelText="Cancel"
      />

      {/* Add/Edit Dialog */}
      <MedicineFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        medicine={editingMedicine}
        onSave={handleSave}
      />
    </div>
  );
}