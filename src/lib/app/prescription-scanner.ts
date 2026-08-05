/**
 * Shared types for the AI-powered Prescription Scanner.
 *
 * The VLM analyzes a prescription image/PDF and returns structured data that
 * can be reviewed and saved into the medicine store.
 */

/** Time-of-day buckets the AI may identify from a prescription. */
export type TimeOfDay = "Morning" | "Afternoon" | "Evening" | "Night";

/** A single medicine extracted from a prescription. */
export interface ExtractedMedicine {
  /** Medicine brand or generic name (e.g. "Paracetamol", "Amoxicillin"). */
  name: string;
  /** Strength with unit (e.g. "500 mg", "5 ml", "250 mg/5ml"). */
  strength: string;
  /** Dosage instruction (e.g. "1 tablet", "2 teaspoons"). */
  dosage: string;
  /** How often to take it (e.g. "Twice daily", "Every 8 hours"). */
  frequency: string;
  /** Reminder times as HH:MM (24h), derived from frequency / time-of-day. */
  times: string[];
  /** Time-of-day hints from the prescription. */
  timeOfDay: TimeOfDay[];
  /** Treatment duration (e.g. "7 days", "2 weeks"). */
  duration: string;
  /** Special instructions (e.g. "After meals", "Do not crush"). */
  instructions: string;
  /** AI confidence 0–1 for this medicine overall. */
  confidence: number;
  /** Per-field confidence flags — true means the AI is uncertain. */
  uncertainFields: string[];
}

/** Response shape returned by the /api/scan-prescription endpoint. */
export interface ScanPrescriptionResponse {
  ok: boolean;
  /** Extracted medicines (may be multiple). */
  medicines: ExtractedMedicine[];
  /** Raw OCR text for transparency / debugging. */
  rawText?: string;
  /** Error message if ok === false. */
  error?: string;
}

/** Maximum file size accepted (10 MB). */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** Accepted MIME types. */
export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
];

export const ACCEPTED_PDF_TYPE = "application/pdf";

export function isImageType(type: string): boolean {
  return ACCEPTED_IMAGE_TYPES.includes(type.toLowerCase());
}

export function isPdfType(type: string): boolean {
  return type.toLowerCase() === ACCEPTED_PDF_TYPE;
}

/**
 * Validate an uploaded file before sending to the API.
 * Returns an error string if invalid, or null if valid.
 */
export function validateScanFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE) {
    return `File is too large. Maximum size is ${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB.`;
  }
  if (file.size < 1024) {
    return "File appears to be empty or corrupted.";
  }
  if (!isImageType(file.type) && !isPdfType(file.type)) {
    return "Unsupported file type. Please upload a JPG, PNG, WebP, or PDF file.";
  }
  return null;
}
