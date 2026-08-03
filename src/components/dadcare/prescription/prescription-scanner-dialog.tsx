"use client";

import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertCircle,
  Camera,
  Upload,
  Loader,
  CheckCircle,
  Image as ImageIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PrescriptionReviewScreen } from "./prescription-review-screen";
import { extractTextFromImage, base64ToCanvas, cleanupOCR } from "@/lib/dadcare/ocr";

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

interface PrescriptionScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMedicinesExtracted: (medicines: ExtractedMedicine[]) => void;
}

export function PrescriptionScannerDialog({
  open,
  onOpenChange,
  onMedicinesExtracted,
}: PrescriptionScannerDialogProps) {
  const [step, setStep] = useState<"upload" | "processing" | "review">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [base64, setBase64] = useState<string>("");
  const [preview, setPreview] = useState<string>("");
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    if (!file) return;

    // Validate file type
    const validTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!validTypes.includes(file.type)) {
      setError("Only JPG, PNG, and PDF files are supported");
      return;
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10MB");
      return;
    }

    setSelectedFile(file);
    setError("");

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setPreview(result);
      const base64Data = result.split(",")[1];
      setBase64(base64Data);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleCameraClick = () => {
    cameraInputRef.current?.click();
  };

  const handleAnalyze = async () => {
    if (!base64 || !selectedFile) return;

    setStep("processing");
    setLoading(true);
    setError("");

    try {
      console.log("[PrescriptionScanner] Starting analysis...");

      // Step 1: Extract text using OCR (for non-PDF files)
      let ocrText = "";
      if (selectedFile.type !== "application/pdf") {
        try {
          console.log("[PrescriptionScanner] Performing OCR...");
          const canvas = await base64ToCanvas(base64);
          ocrText = await extractTextFromImage(canvas.toDataURL());
          console.log("[PrescriptionScanner] OCR extracted:", ocrText.length, "chars");
        } catch (ocrErr) {
          console.warn("[PrescriptionScanner] OCR failed (will continue):", ocrErr);
          // Continue without OCR text - AI can still analyze the image
        }
      }

      // Step 2: Send to AI for analysis
      console.log("[PrescriptionScanner] Sending to AI analysis...");
      const response = await fetch("/api/prescription/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64,
          fileType: selectedFile.type,
          ocrText,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Analysis failed");
      }

      const result: AnalysisResult = await response.json();
      console.log("[PrescriptionScanner] Analysis complete:", result.medicines.length, "medicines");

      setAnalysisResult(result);
      setStep("review");
    } catch (err) {
      console.error("[PrescriptionScanner] Error:", err);
      setError(err instanceof Error ? err.message : "Analysis failed");
      setStep("upload");
    } finally {
      setLoading(false);
      await cleanupOCR();
    }
  };

  const handleConfirm = (medicines: ExtractedMedicine[]) => {
    onMedicinesExtracted(medicines);
    onOpenChange(false);
    // Reset state
    setStep("upload");
    setSelectedFile(null);
    setBase64("");
    setPreview("");
    setAnalysisResult(null);
    setError("");
  };

  const handleCancel = () => {
    setStep("upload");
    setSelectedFile(null);
    setBase64("");
    setPreview("");
    setAnalysisResult(null);
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Scan Prescription</DialogTitle>
          <DialogDescription>
            Upload an image or PDF of your prescription to automatically extract medicine details
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <UploadScreen
            preview={preview}
            selectedFile={selectedFile}
            error={error}
            onFileSelect={handleFileSelect}
            onUploadClick={handleUploadClick}
            onCameraClick={handleCameraClick}
            onAnalyze={handleAnalyze}
            onCancel={handleCancel}
            onClearFile={() => {
              setPreview("");
              setSelectedFile(null);
            }}
            fileInputRef={fileInputRef}
            cameraInputRef={cameraInputRef}
          />
        )}

        {step === "processing" && (
          <ProcessingScreen loading={loading} />
        )}

        {step === "review" && analysisResult && (
          <PrescriptionReviewScreen
            result={analysisResult}
            onConfirm={handleConfirm}
            onBackToUpload={() => setStep("upload")}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface UploadScreenProps {
  preview: string;
  selectedFile: File | null;
  error: string;
  onFileSelect: (file: File) => void;
  onUploadClick: () => void;
  onCameraClick: () => void;
  onAnalyze: () => void;
  onCancel: () => void;
  onClearFile: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  cameraInputRef: React.RefObject<HTMLInputElement | null>;
}

function UploadScreen({
  preview,
  selectedFile,
  error,
  onFileSelect,
  onUploadClick,
  onCameraClick,
  onAnalyze,
  onCancel,
  onClearFile,
  fileInputRef,
  cameraInputRef,
}: UploadScreenProps) {
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-900/40 dark:bg-rose-950/20 flex gap-3">
          <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-rose-700 dark:text-rose-300">Error</p>
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
          </div>
        </div>
      )}

      {!preview ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50 p-8 text-center dark:border-blue-900/40 dark:bg-blue-950/20 cursor-pointer transition hover:border-blue-300"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(e) => e.target.files?.[0] && onFileSelect(e.target.files[0])}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => e.target.files?.[0] && onFileSelect(e.target.files[0])}
            className="hidden"
          />

          <div className="space-y-3">
            <ImageIcon className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" />
            <div>
              <p className="font-medium text-blue-900 dark:text-blue-100">
                Drop your prescription here or click to upload
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                JPG, PNG, or PDF • Max 10MB
              </p>
            </div>
            <div className="flex gap-2 justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onUploadClick}
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                Choose File
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCameraClick}
                className="gap-2"
              >
                <Camera className="h-4 w-4" />
                Take Photo
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <img src={preview} alt="Prescription preview" className="w-full h-auto" />
          </Card>

          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900/40 dark:bg-blue-950/20 flex gap-2">
            <CheckCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                File selected: {selectedFile?.name}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                {(selectedFile?.size || 0) > 1024 * 1024
                  ? ((selectedFile?.size || 0) / (1024 * 1024)).toFixed(1) + " MB"
                  : ((selectedFile?.size || 0) / 1024).toFixed(1) + " KB"}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={onClearFile}
              variant="outline"
              className="flex-1"
            >
              Upload Different
            </Button>
            <Button onClick={onAnalyze} className="flex-1 gap-2">
              Analyze
            </Button>
          </div>
        </div>
      )}

      <Button variant="ghost" onClick={onCancel} className="w-full">
        Cancel
      </Button>
    </div>
  );
}

function ProcessingScreen({ loading }: { loading: boolean }) {
  return (
    <div className="py-12 text-center space-y-4">
      <div className="flex justify-center">
        <div className={cn("relative h-12 w-12", loading && "animate-spin")}>
          <Loader className="h-12 w-12 text-blue-600 dark:text-blue-400" />
        </div>
      </div>
      <div>
        <p className="font-medium text-gray-900 dark:text-gray-100">Analyzing prescription...</p>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          This may take a few moments as we extract medicine information
        </p>
      </div>
    </div>
  );
}
