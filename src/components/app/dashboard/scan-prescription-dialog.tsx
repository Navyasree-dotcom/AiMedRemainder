"use client";

import { useState, useRef, useCallback, useEffect, type ChangeEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  Upload,
  FileText,
  Scan,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  Plus,
  Trash2,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/lib/app/store";
import {
  DEFAULT_TIMES,
  type Frequency,
  type MedicineType,
  MEDICINE_TYPES,
  FREQUENCIES,
} from "@/lib/app/types";
import {
  validateScanFile,
  type ExtractedMedicine,
  type ScanPrescriptionResponse,
} from "@/lib/app/prescription-scanner";
import { cn } from "@/lib/utils";

interface ScanPrescriptionDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

type Stage = "upload" | "scanning" | "review";
type Tab = "camera" | "image" | "pdf";

/** Editable medicine row shown in the review stage. */
interface EditableMedicine extends ExtractedMedicine {
  id: string;
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function ScanPrescriptionDialog({
  open,
  onOpenChange,
}: ScanPrescriptionDialogProps) {
  const { toast } = useToast();
  const addMedicine = useAppStore((s) => s.addMedicine);

  const [stage, setStage] = useState<Stage>("upload");
  const [tab, setTab] = useState<Tab>("image");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<{
    data: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [medicines, setMedicines] = useState<EditableMedicine[]>([]);
  const [rawText, setRawText] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Cleanup: stop the camera when the component unmounts (e.g., dialog closed
  // without going through reset, or page navigation).
  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
  }, []);

  // ── Reset everything when dialog closes ──────────────────────────────────
  function reset() {
    stopCamera();
    setStage("upload");
    setPreviewUrl(null);
    setPendingFile(null);
    setMedicines([]);
    setRawText("");
    setError(null);
  }

  function handleOpenChange(v: boolean) {
    if (!v) reset();
    onOpenChange(v);
  }

  // ── File handling ────────────────────────────────────────────────────────
  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
    e.target.value = ""; // allow re-selecting the same file
  }

  function processFile(file: File) {
    setError(null);
    const validationError = validateScanFile(file);
    if (validationError) {
      setError(validationError);
      toast({
        title: "File not accepted",
        description: validationError,
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // result is "data:<mime>;base64,<data>"
      const [meta, base64] = result.split(",");
      const mimeMatch = /data:([^;]+)/.exec(meta);
      const mimeType = mimeMatch?.[1] ?? file.type;

      setPendingFile({ data: base64, mimeType, name: file.name });
      setPreviewUrl(file.type.startsWith("image/") ? result : null);
    };
    reader.onerror = () => {
      setError("Could not read the file. Please try again.");
    };
    reader.readAsDataURL(file);
  }

  // ── Camera ───────────────────────────────────────────────────────────────

  /**
   * Start the camera.
   *
   * CRITICAL: We set cameraActive=true FIRST so the <video> element mounts,
   * then wait for the ref to become available before attaching the stream.
   * Previously, the stream was obtained before the video element existed,
   * so srcObject was never set — resulting in a blank preview.
   *
   * Constraint fallback chain:
   * 1. Rear camera (facingMode: ideal "environment")
   * 2. Front camera (facingMode: ideal "user")
   * 3. Any camera (no facingMode constraint)
   */
  async function startCamera() {
    setCameraError(null);

    // Check browser support first.
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera is not supported in this browser. Try uploading a photo instead.");
      return;
    }

    // Step 1: Set cameraActive so the <video> element mounts.
    setCameraActive(true);

    // Step 2: Wait for the video element ref to be available (it mounts in
    // the next render cycle). We use requestAnimationFrame for this.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    const video = cameraVideoRef.current;
    if (!video) {
      setCameraError("Could not initialize the camera preview. Please try again.");
      setCameraActive(false);
      return;
    }

    // Constraint fallback chain: rear → front → any.
    const constraints = [
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: true, audio: false },
    ];

    let stream: MediaStream | null = null;
    let lastError: unknown = null;

    for (const constraint of constraints) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraint);
        break; // success
      } catch (err) {
        lastError = err;
        // If it's a permission denial, no point trying other constraints.
        const e = err as DOMException;
        if (e.name === "NotAllowedError" || e.name === "SecurityError") break;
        // Otherwise try the next constraint.
      }
    }

    if (!stream) {
      const e = lastError as DOMException;
      if (e?.name === "NotAllowedError" || e?.name === "SecurityError") {
        setCameraError("Camera permission denied. Please allow camera access in your browser settings, then try again.");
      } else if (e?.name === "NotFoundError" || e?.name === "OverconstrainedError") {
        setCameraError("No camera found on this device. Try uploading a photo instead.");
      } else if (e?.name === "NotReadableError") {
        setCameraError("The camera is already in use by another app. Close it and try again.");
      } else if (e?.name === "NotSupportedError") {
        setCameraError("Camera is not supported in this browser. Try uploading a photo instead.");
      } else {
        setCameraError("Could not access the camera. Try uploading a photo instead.");
      }
      setCameraActive(false);
      return;
    }

    // Step 3: Attach the stream and wait for metadata to load before playing.
    cameraStreamRef.current = stream;
    try {
      video.srcObject = stream;

      // Wait for the video element to be ready (loadedmetadata event)
      // before calling play() — this prevents blank previews.
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Video metadata load timeout")), 5000);
        video.onloadedmetadata = () => {
          clearTimeout(timeout);
          resolve();
        };
      });

      await video.play();
    } catch {
      setCameraError("Could not start the camera preview. Try uploading a photo instead.");
      stopCamera();
    }
  }

  function stopCamera() {
    // Stop all MediaStream tracks to release the camera.
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    // Clear the video element's srcObject.
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  function capturePhoto() {
    const video = cameraVideoRef.current;
    const canvas = cameraCanvasRef.current;
    if (!video || !canvas) return;

    // Wait until video has valid dimensions.
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      setCameraError("Camera is not ready yet. Please wait a moment and try again.");
      return;
    }

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], "prescription-camera.jpg", { type: "image/jpeg" });
        stopCamera();
        processFile(file);
      },
      "image/jpeg",
      0.92,
    );
  }

  // ── Scan (call the API) ──────────────────────────────────────────────────
  const scan = useCallback(async () => {
    if (!pendingFile) return;
    setStage("scanning");
    setError(null);

    try {
      const res = await fetch("/api/scan-prescription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: pendingFile.data, mimeType: pendingFile.mimeType }),
      });

      // Safely parse the response — handle non-JSON error pages (HTML 404/500).
      let data: ScanPrescriptionResponse;
      try {
        data = await res.json();
      } catch {
        // The server returned HTML (error page) instead of JSON.
        throw new Error(
          res.status === 404
            ? "The scanner service is not available. Please try again later."
            : res.status >= 500
              ? "The server encountered an error. Please try again."
              : "Could not analyze the prescription. Please try again.",
        );
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to scan the prescription.");
      }

      if (data.medicines.length === 0) {
        setError(
          "No medicines could be identified in this prescription. Try a clearer photo or enter medicines manually.",
        );
        setStage("upload");
        return;
      }

      setMedicines(data.medicines.map((m) => ({ ...m, id: uid() })));
      setRawText(data.rawText || "");
      setStage("review");
      toast({
        title: `Found ${data.medicines.length} medicine${data.medicines.length === 1 ? "" : "s"}`,
        description: "Review the extracted details and save.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error.";
      setError(msg);
      setStage("upload");
      toast({
        title: "Scan failed",
        description: msg,
        variant: "destructive",
      });
    }
  }, [pendingFile, toast]);

  // ── Review: save confirmed medicines ─────────────────────────────────────
  function handleSaveAll() {
    const valid = medicines.filter((m) => m.name.trim());
    if (valid.length === 0) {
      toast({ title: "Nothing to save", description: "No valid medicines to add.", variant: "destructive" });
      return;
    }

    for (const m of valid) {
      const frequency = mapFrequency(m.frequency);
      const times = m.times.length ? m.times : DEFAULT_TIMES[frequency];
      addMedicine({
        name: m.name.trim(),
        dosage: (m.strength || m.dosage || "").trim(),
        type: "Tablet",
        frequency,
        times,
        notes: [m.instructions, m.duration ? `Duration: ${m.duration}` : ""]
          .filter(Boolean)
          .join("\n")
          .trim(),
      });
    }

    toast({
      title: `${valid.length} medicine${valid.length === 1 ? "" : "s"} added`,
      description: "You can review and edit them on the Medicines page.",
    });
    reset();
    onOpenChange(false);
  }

  function handleRemoveMedicine(id: string) {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
  }

  function handleUpdateMedicine(id: string, field: keyof EditableMedicine, value: unknown) {
    setMedicines((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const updated = { ...m, [field]: value };
        // If frequency changes, update the default times.
        if (field === "frequency") {
          updated.times = DEFAULT_TIMES[mapFrequency(value as string)];
        }
        // Remove from uncertainFields when user edits.
        updated.uncertainFields = m.uncertainFields.filter((f) => f !== field);
        return updated;
      }),
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl scrollbar-app">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <Scan className="h-4 w-4" />
            </span>
            Scan Prescription
          </DialogTitle>
          <DialogDescription>
            Take a photo or upload a prescription — AI will extract your medicine details automatically.
          </DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {stage === "upload" && (
            <UploadStage
              key="upload"
              tab={tab}
              setTab={setTab}
              previewUrl={previewUrl}
              pendingFile={pendingFile}
              error={error}
              cameraActive={cameraActive}
              cameraError={cameraError}
              cameraVideoRef={cameraVideoRef}
              cameraCanvasRef={cameraCanvasRef}
              fileInputRef={fileInputRef}
              onFileSelect={handleFileSelect}
 onStartCamera={startCamera}
              onCapture={capturePhoto}
              onClear={() => {
                setPendingFile(null);
                setPreviewUrl(null);
                setError(null);
              }}
              onScan={scan}
            />
          )}

          {stage === "scanning" && <ScanningStage key="scanning" previewUrl={previewUrl} />}

          {stage === "review" && (
            <ReviewStage
              key="review"
              medicines={medicines}
              rawText={rawText}
              onUpdate={handleUpdateMedicine}
              onRemove={handleRemoveMedicine}
              onSaveAll={handleSaveAll}
              onRescan={() => {
                setStage("upload");
                setMedicines([]);
                setRawText("");
              }}
            />
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

// ── Upload Stage ─────────────────────────────────────────────────────────────

interface UploadStageProps {
  tab: Tab;
  setTab: (t: Tab) => void;
  previewUrl: string | null;
  pendingFile: { data: string; mimeType: string; name: string } | null;
  error: string | null;
  cameraActive: boolean;
  cameraError: string | null;
  cameraVideoRef: React.RefObject<HTMLVideoElement | null>;
  cameraCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelect: (e: ChangeEvent<HTMLInputElement>) => void;
  onStartCamera: () => void;
  onCapture: () => void;
  onClear: () => void;
  onScan: () => void;
}

function UploadStage({
  tab,
  setTab,
  previewUrl,
  pendingFile,
  error,
  cameraActive,
  cameraError,
  cameraVideoRef,
  cameraCanvasRef,
  fileInputRef,
  onFileSelect,
  onStartCamera,
  onCapture,
  onClear,
  onScan,
}: UploadStageProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-4"
    >
      {/* Tabs */}
      <div className="flex gap-1.5 rounded-lg border border-border bg-muted/40 p-1">
        <TabButton active={tab === "camera"} onClick={() => setTab("camera")} icon={Camera} label="Camera" />
        <TabButton active={tab === "image"} onClick={() => setTab("image")} icon={ImageIcon} label="Image" />
        <TabButton active={tab === "pdf"} onClick={() => setTab("pdf")} icon={FileText} label="PDF" />
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Camera tab */}
      {tab === "camera" && (
        <div className="space-y-3">
          <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={onFileSelect} className="hidden" />
          {!cameraActive ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border py-12 text-center">
              <Camera className="h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Take a photo of your prescription</p>
              <p className="mt-1 text-xs text-muted-foreground">Ensure good lighting and focus on the text</p>
              {cameraError && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-left text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{cameraError}</span>
                </div>
              )}
              <Button onClick={onStartCamera} className="mt-4 gap-1.5">
                <Camera className="h-4 w-4" />
                {cameraError ? "Try Again" : "Open Camera"}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
                <video ref={cameraVideoRef} className="w-full" playsInline muted autoPlay />
                <canvas ref={cameraCanvasRef} className="hidden" />
              </div>
              {cameraError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{cameraError}</span>
                </div>
              )}
              <div className="flex gap-2">
                <Button onClick={onCapture} className="flex-1 gap-1.5">
                  <Camera className="h-4 w-4" />
                  Capture Photo
                </Button>
                <Button variant="outline" onClick={() => { onClear(); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Image upload tab */}
      {tab === "image" && (
        <div className="space-y-3">
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,image/gif,image/bmp" onChange={onFileSelect} className="hidden" />
          {!pendingFile ? (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border py-12 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <Upload className="h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Click to upload an image</p>
              <p className="mt-1 text-xs text-muted-foreground">JPG, PNG, WebP up to 10 MB</p>
            </button>
          ) : (
            <FilePreview previewUrl={previewUrl} pendingFile={pendingFile} onClear={onClear} onScan={onScan} />
          )}
        </div>
      )}

      {/* PDF upload tab */}
      {tab === "pdf" && (
        <div className="space-y-3">
          <input ref={fileInputRef} type="file" accept="application/pdf" onChange={onFileSelect} className="hidden" />
          {!pendingFile ? (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border py-12 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <FileText className="h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Click to upload a PDF</p>
              <p className="mt-1 text-xs text-muted-foreground">Digital prescription PDFs up to 10 MB</p>
            </button>
          ) : (
            <FilePreview previewUrl={previewUrl} pendingFile={pendingFile} onClear={onClear} onScan={onScan} />
          )}
        </div>
      )}
    </motion.div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Camera;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium transition-all",
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function FilePreview({
  previewUrl,
  pendingFile,
  onClear,
  onScan,
}: {
  previewUrl: string | null;
  pendingFile: { data: string; mimeType: string; name: string };
  onClear: () => void;
  onScan: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-muted/30">
        {previewUrl ? (
          <img src={previewUrl} alt="Prescription preview" className="max-h-64 w-full object-contain" />
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-10 w-10 text-primary" />
            <p className="mt-3 text-sm font-medium">{pendingFile.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">PDF ready to scan</p>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button onClick={onScan} className="flex-1 gap-1.5">
          <Sparkles className="h-4 w-4" />
          Scan with AI
        </Button>
        <Button variant="outline" onClick={onClear} className="gap-1.5">
          <X className="h-4 w-4" />
          Remove
        </Button>
      </div>
    </div>
  );
}

// ── Scanning Stage ───────────────────────────────────────────────────────────

function ScanningStage({ previewUrl }: { previewUrl: string | null }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-col items-center justify-center py-16 text-center"
    >
      <div className="relative">
        {previewUrl ? (
          <img src={previewUrl} alt="Scanning" className="h-32 w-32 rounded-2xl object-cover opacity-60" />
        ) : (
          <div className="grid h-32 w-32 place-items-center rounded-2xl bg-primary/10">
            <FileText className="h-12 w-12 text-primary" />
          </div>
        )}
        <div className="absolute inset-0 grid place-items-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
        {/* Scanning line animation */}
        <motion.div
          className="absolute left-0 right-0 h-0.5 bg-primary shadow-glow"
          initial={{ top: "0%" }}
          animate={{ top: ["0%", "100%", "0%"] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <p className="mt-6 text-base font-semibold">Analyzing prescription…</p>
      <p className="mt-1 text-sm text-muted-foreground">AI is reading the text and extracting medicine details</p>
    </motion.div>
  );
}

// ── Review Stage ─────────────────────────────────────────────────────────────

interface ReviewStageProps {
  medicines: EditableMedicine[];
  rawText: string;
  onUpdate: (id: string, field: keyof EditableMedicine, value: unknown) => void;
  onRemove: (id: string) => void;
  onSaveAll: () => void;
  onRescan: () => void;
}

function ReviewStage({
  medicines,
  rawText,
  onUpdate,
  onRemove,
  onSaveAll,
  onRescan,
}: ReviewStageProps) {
  const [showRawText, setShowRawText] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-4"
    >
      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
        <span className="text-emerald-700 dark:text-emerald-400">
          Found <strong>{medicines.length}</strong> medicine{medicines.length === 1 ? "" : "s"}. Review and edit before saving.
        </span>
      </div>

      {/* Medicine cards */}
      <div className="space-y-3">
        {medicines.map((m, idx) => (
          <MedicineReviewCard
            key={m.id}
            medicine={m}
            index={idx}
            onUpdate={onUpdate}
            onRemove={onRemove}
          />
        ))}
      </div>

      {/* Raw OCR text (collapsible) */}
      {rawText && (
        <div>
          <button
            onClick={() => setShowRawText((v) => !v)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {showRawText ? "▾ Hide" : "▸ Show"} extracted text
          </button>
          {showRawText && (
            <pre className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-border bg-muted/30 p-3 text-xs whitespace-pre-wrap scrollbar-app">
              {rawText}
            </pre>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <Button onClick={onSaveAll} className="flex-1 gap-1.5">
          <Plus className="h-4 w-4" />
          Save {medicines.length} Medicine{medicines.length === 1 ? "" : "s"}
        </Button>
        <Button variant="outline" onClick={onRescan} className="gap-1.5">
          <RotateCcw className="h-4 w-4" />
          Rescan
        </Button>
      </div>
    </motion.div>
  );
}

function MedicineReviewCard({
  medicine,
  index,
  onUpdate,
  onRemove,
}: {
  medicine: EditableMedicine;
  index: number;
  onUpdate: (id: string, field: keyof EditableMedicine, value: unknown) => void;
  onRemove: (id: string) => void;
}) {
  const isUncertain = (field: string) => medicine.uncertainFields.includes(field);
  const lowConfidence = medicine.confidence < 0.6;

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
            {index + 1}
          </span>
          {lowConfidence && (
            <Badge variant="outline" className="gap-1 border-amber-500/30 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3 w-3" />
              Low confidence
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-rose-500 hover:text-rose-600"
          onClick={() => onRemove(medicine.id)}
          aria-label="Remove medicine"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ReviewField
          label="Medicine Name"
          value={medicine.name}
          uncertain={isUncertain("name")}
          onChange={(v) => onUpdate(medicine.id, "name", v)}
          required
        />
        <ReviewField
          label="Strength"
          value={medicine.strength}
          uncertain={isUncertain("strength")}
          onChange={(v) => onUpdate(medicine.id, "strength", v)}
          placeholder="e.g. 500 mg"
        />
        <ReviewField
          label="Dosage"
          value={medicine.dosage}
          uncertain={isUncertain("dosage")}
          onChange={(v) => onUpdate(medicine.id, "dosage", v)}
          placeholder="e.g. 1 tablet"
        />
        <div className="space-y-1.5">
          <Label className={cn(isUncertain("frequency") && "text-amber-600 dark:text-amber-400")}>
            Frequency {isUncertain("frequency") && "⚠"}
          </Label>
          <Select
            value={mapFrequency(medicine.frequency)}
            onValueChange={(v) => onUpdate(medicine.id, "frequency", v)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCIES.map((f) => (
                <SelectItem key={f} value={f}>{f}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ReviewField
          label="Duration"
          value={medicine.duration}
          uncertain={isUncertain("duration")}
          onChange={(v) => onUpdate(medicine.id, "duration", v)}
          placeholder="e.g. 7 days"
        />
        <ReviewField
          label="Instructions"
          value={medicine.instructions}
          uncertain={isUncertain("instructions")}
          onChange={(v) => onUpdate(medicine.id, "instructions", v)}
          placeholder="e.g. After meals"
        />
      </div>

      {/* Times display */}
      {medicine.times.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {medicine.times.map((t) => (
            <Badge key={t} variant="outline" className="bg-primary/5">
              {formatTime(t)}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewField({
  label,
  value,
  onChange,
  placeholder,
  uncertain,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  uncertain?: boolean;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label className={cn(uncertain && "text-amber-600 dark:text-amber-400")}>
        {label} {uncertain && "⚠"} {required && <span className="text-rose-500">*</span>}
      </Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(uncertain && "border-amber-500/50 bg-amber-500/5")}
      />
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function mapFrequency(freq: string): Frequency {
  const f = freq.toLowerCase();
  if (f.includes("three") || f.includes("3 time")) return "Three Times Daily";
  if (f.includes("twice") || f.includes("2 time") || f.includes("two")) return "Twice Daily";
  return "Once Daily";
}

function formatTime(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}
