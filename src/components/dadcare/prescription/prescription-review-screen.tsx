"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle, ChevronDown, ChevronUp, Gauge } from "lucide-react";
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

interface AnalysisResult {
  medicines: ExtractedMedicine[];
  rawText: string;
  confidence: "high" | "medium" | "low";
  warnings?: string[];
}

interface PrescriptionReviewScreenProps {
  result: AnalysisResult;
  onConfirm: (medicines: ExtractedMedicine[]) => void;
  onBackToUpload: () => void;
}

export function PrescriptionReviewScreen({
  result,
  onConfirm,
  onBackToUpload,
}: PrescriptionReviewScreenProps) {
  const [medicines, setMedicines] = useState<ExtractedMedicine[]>(result.medicines);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const handleMedicineChange = (index: number, field: keyof ExtractedMedicine, value: any) => {
    const updated = [...medicines];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };
    setMedicines(updated);
  };

  const handleDeleteMedicine = (index: number) => {
    setMedicines(medicines.filter((_, i) => i !== index));
    if (expandedIndex === index) {
      setExpandedIndex(null);
    }
  };

  const handleAddMedicine = () => {
    const newMedicine: ExtractedMedicine = {
      name: "",
      strength: "",
      dosage: "",
      frequency: "",
      duration: "",
      instructions: "",
      confidence: 0,
      warnings: [],
    };
    setMedicines([...medicines, newMedicine]);
    setExpandedIndex(medicines.length);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "text-green-600 dark:text-green-400";
    if (confidence >= 0.5) return "text-yellow-600 dark:text-yellow-400";
    return "text-rose-600 dark:text-rose-400";
  };

  const getConfidenceBg = (confidence: number) => {
    if (confidence >= 0.8) return "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/40";
    if (confidence >= 0.5)
      return "bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900/40";
    return "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40";
  };

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-4">
      {/* Overall Warnings */}
      {(result.warnings?.length || result.confidence !== "high") && (
        <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-900/40 dark:bg-yellow-950/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
              Review Carefully
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {result.confidence !== "high" && (
              <p className="text-yellow-700 dark:text-yellow-300">
                Analysis confidence is <span className="font-medium">{result.confidence}</span> —
                please review all extracted information carefully.
              </p>
            )}
            {result.warnings?.map((warning, i) => (
              <p key={i} className="text-yellow-700 dark:text-yellow-300">
                • {warning}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Medicines List */}
      {medicines.length === 0 ? (
        <div className="text-center py-8 text-gray-600 dark:text-gray-400">
          <p className="text-sm">No medicines extracted from prescription</p>
          <Button variant="outline" size="sm" onClick={handleAddMedicine} className="mt-4">
            Add Manually
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {medicines.map((medicine, index) => (
            <MedicineCard
              key={index}
              medicine={medicine}
              index={index}
              isExpanded={expandedIndex === index}
              isEditing={editingIndex === index}
              onToggleExpand={() =>
                setExpandedIndex(expandedIndex === index ? null : index)
              }
              onToggleEdit={() =>
                setEditingIndex(editingIndex === index ? null : index)
              }
              onChange={handleMedicineChange}
              onDelete={handleDeleteMedicine}
              getConfidenceColor={getConfidenceColor}
              getConfidenceBg={getConfidenceBg}
            />
          ))}

          <Button
            variant="outline"
            className="w-full"
            onClick={handleAddMedicine}
          >
            Add Another Medicine
          </Button>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2 pt-4 sticky bottom-0 bg-white dark:bg-slate-950">
        <Button variant="outline" onClick={onBackToUpload} className="flex-1">
          Back
        </Button>
        <Button
          onClick={() => onConfirm(medicines)}
          disabled={medicines.length === 0}
          className="flex-1"
        >
          Add to Medicines
        </Button>
      </div>
    </div>
  );
}

interface MedicineCardProps {
  medicine: ExtractedMedicine;
  index: number;
  isExpanded: boolean;
  isEditing: boolean;
  onToggleExpand: () => void;
  onToggleEdit: () => void;
  onChange: (index: number, field: keyof ExtractedMedicine, value: any) => void;
  onDelete: (index: number) => void;
  getConfidenceColor: (confidence: number) => string;
  getConfidenceBg: (confidence: number) => string;
}

function MedicineCard({
  medicine,
  index,
  isExpanded,
  isEditing,
  onToggleExpand,
  onToggleEdit,
  onChange,
  onDelete,
  getConfidenceColor,
  getConfidenceBg,
}: MedicineCardProps) {
  return (
    <Card className={cn(
      "border transition",
      isEditing && "border-blue-300 dark:border-blue-700"
    )}>
      <button
        onClick={onToggleExpand}
        className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-slate-900/50"
      >
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900 dark:text-gray-100 truncate">
            {medicine.name || "(No name)"}
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            {medicine.strength && medicine.dosage
              ? `${medicine.strength} • ${medicine.dosage}`
              : medicine.strength || medicine.dosage || "No details"}
          </p>
        </div>

        <div className="flex items-center gap-2 ml-2">
          <div className="flex items-center gap-1">
            <Gauge className={cn("h-4 w-4", getConfidenceColor(medicine.confidence))} />
            <span className={cn("text-xs font-medium", getConfidenceColor(medicine.confidence))}>
              {Math.round(medicine.confidence * 100)}%
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-gray-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-400" />
          )}
        </div>
      </button>

      {isExpanded && (
        <CardContent className={cn(
          "border-t pt-4 space-y-4",
          getConfidenceBg(medicine.confidence),
          "border-t-inherit"
        )}>
          {/* Warnings */}
          {medicine.warnings && medicine.warnings.length > 0 && (
            <div className="rounded border border-yellow-200 dark:border-yellow-900/40 bg-yellow-50 dark:bg-yellow-950/10 p-2">
              {medicine.warnings.map((warning, i) => (
                <p key={i} className="text-xs text-yellow-700 dark:text-yellow-300">
                  ⚠ {warning}
                </p>
              ))}
            </div>
          )}

          {isEditing ? (
            <EditMedicineForm
              medicine={medicine}
              index={index}
              onChange={onChange}
              onCancel={onToggleEdit}
            />
          ) : (
            <MedicineDetails
              medicine={medicine}
              onEdit={onToggleEdit}
              onDelete={() => onDelete(index)}
            />
          )}
        </CardContent>
      )}
    </Card>
  );
}

interface MedicineDetailsProps {
  medicine: ExtractedMedicine;
  onEdit: () => void;
  onDelete: () => void;
}

function MedicineDetails({
  medicine,
  onEdit,
  onDelete,
}: MedicineDetailsProps) {
  return (
    <div className="space-y-3">
      {/* Read-only display */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Name</p>
          <p className="text-gray-900 dark:text-gray-100">{medicine.name || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Strength</p>
          <p className="text-gray-900 dark:text-gray-100">{medicine.strength || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Dosage</p>
          <p className="text-gray-900 dark:text-gray-100">{medicine.dosage || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Frequency</p>
          <p className="text-gray-900 dark:text-gray-100">{medicine.frequency || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Duration</p>
          <p className="text-gray-900 dark:text-gray-100">{medicine.duration || "—"}</p>
        </div>
        {medicine.instructions && (
          <div className="col-span-2">
            <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Instructions</p>
            <p className="text-gray-900 dark:text-gray-100">{medicine.instructions}</p>
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onEdit} className="flex-1">
          Edit
        </Button>
        <Button variant="outline" size="sm" onClick={onDelete} className="flex-1 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20">
          Delete
        </Button>
      </div>
    </div>
  );
}

interface EditMedicineFormProps {
  medicine: ExtractedMedicine;
  index: number;
  onChange: (index: number, field: keyof ExtractedMedicine, value: any) => void;
  onCancel: () => void;
}

function EditMedicineForm({
  medicine,
  index,
  onChange,
  onCancel,
}: EditMedicineFormProps) {
  return (
    <div className="space-y-3">
      {/* Edit form */}
      <div className="space-y-3 text-sm">
        <div>
          <Label htmlFor={`name-${index}`} className="text-xs">
            Medicine Name
          </Label>
          <Input
            id={`name-${index}`}
            value={medicine.name}
            onChange={(e) => onChange(index, "name", e.target.value)}
            placeholder="e.g., Aspirin"
            className="text-sm h-8 mt-1"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor={`strength-${index}`} className="text-xs">
              Strength
            </Label>
            <Input
              id={`strength-${index}`}
              value={medicine.strength}
              onChange={(e) => onChange(index, "strength", e.target.value)}
              placeholder="e.g., 500mg"
              className="text-sm h-8 mt-1"
            />
          </div>
          <div>
            <Label htmlFor={`dosage-${index}`} className="text-xs">
              Dosage
            </Label>
            <Input
              id={`dosage-${index}`}
              value={medicine.dosage}
              onChange={(e) => onChange(index, "dosage", e.target.value)}
              placeholder="e.g., 2 tablets"
              className="text-sm h-8 mt-1"
            />
          </div>
        </div>

        <div>
          <Label htmlFor={`frequency-${index}`} className="text-xs">
            Frequency
          </Label>
          <Input
            id={`frequency-${index}`}
            value={medicine.frequency}
            onChange={(e) => onChange(index, "frequency", e.target.value)}
            placeholder="e.g., Twice daily"
            className="text-sm h-8 mt-1"
          />
        </div>

        <div>
          <Label htmlFor={`duration-${index}`} className="text-xs">
            Duration
          </Label>
          <Input
            id={`duration-${index}`}
            value={medicine.duration}
            onChange={(e) => onChange(index, "duration", e.target.value)}
            placeholder="e.g., 7 days"
            className="text-sm h-8 mt-1"
          />
        </div>

        <div>
          <Label htmlFor={`instructions-${index}`} className="text-xs">
            Instructions (Optional)
          </Label>
          <Input
            id={`instructions-${index}`}
            value={medicine.instructions || ""}
            onChange={(e) => onChange(index, "instructions", e.target.value)}
            placeholder="e.g., With food"
            className="text-sm h-8 mt-1"
          />
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onCancel} className="flex-1">
          Done
        </Button>
      </div>
    </div>
  );
}
