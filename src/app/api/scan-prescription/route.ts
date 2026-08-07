import { NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import {
  MAX_FILE_SIZE,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_PDF_TYPE,
  isImageType,
  isPdfType,
  type ExtractedMedicine,
  type ScanPrescriptionResponse,
} from "@/lib/app/prescription-scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // VLM calls can take a while for large prescriptions

/**
 * POST /api/scan-prescription
 *
 * Accepts a base64-encoded image or PDF of a prescription, sends it to the
 * vision language model (VLM), and returns structured medicine data.
 *
 * The VLM performs OCR + entity extraction in a single step — it reads the
 * prescription text AND identifies medicine name, strength, dosage, frequency,
 * timing, duration, and instructions.
 *
 * Security:
 * - The SDK key is never exposed to the client (server-side only).
 * - File size and type are validated.
 * - Basic in-memory rate limiting (10 requests / minute / IP).
 */

// ── Rate limiting ────────────────────────────────────────────────────────────
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 10;
const hits = new Map<string, number[]>();

function rateLimit(ip: string): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (hits.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= RATE_MAX) {
    return { ok: false, retryAfter: Math.ceil((recent[0] + RATE_WINDOW_MS - now) / 1000) };
  }
  recent.push(now);
  hits.set(ip, recent);
  return { ok: true, retryAfter: 0 };
}

function getClientIP(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

// ── VLM prompt ───────────────────────────────────────────────────────────────
const EXTRACTION_PROMPT = `You are a medical prescription analysis assistant. Analyze the prescription image or document provided and extract ALL medicines mentioned.

For each medicine, extract:
- name: The medicine brand or generic name (e.g., "Paracetamol", "Amoxicillin")
- strength: The strength with unit (e.g., "500 mg", "5 ml", "250 mg/5ml")
- dosage: The dose to take (e.g., "1 tablet", "2 teaspoons", "10 ml")
- frequency: How often to take it (e.g., "Once daily", "Twice daily", "Three times daily", "Every 8 hours")
- times: Array of reminder times in 24-hour HH:MM format. Derive from frequency: Once Daily → ["09:00"], Twice Daily → ["09:00", "21:00"], Three Times Daily → ["08:00", "14:00", "20:00"], Every 8 hours → ["08:00", "16:00", "00:00"]. Adjust if specific times are mentioned.
- timeOfDay: Array of time-of-day hints from: "Morning", "Afternoon", "Evening", "Night" — only include those explicitly mentioned or clearly implied.
- duration: Treatment duration (e.g., "7 days", "2 weeks", "1 month"). Empty string if not specified.
- instructions: Special instructions (e.g., "After meals", "Before food", "Do not crush", "With plenty of water"). Empty string if none.
- confidence: Your overall confidence for this medicine (0.0 to 1.0). Lower if handwriting is unclear or text is partial.
- uncertainFields: Array of field names where you are unsure of the value (e.g., ["strength", "dosage"]).

Also extract the raw text visible on the prescription for transparency.

Return a JSON object with this exact structure:
{
  "medicines": [ ... ],
  "rawText": "all text visible on the prescription, line by line"
}

Rules:
- If NO medicines can be identified, return { "medicines": [], "rawText": "..." }.
- If multiple medicines are on the same prescription, include all of them in the array.
- Use empty strings for fields that cannot be determined (not null).
- Times must always be valid HH:MM format.
- Respond with ONLY the JSON object, no markdown fences, no explanation.`;

interface VlmExtractionResult {
  medicines: ExtractedMedicine[];
  rawText?: string;
}

/**
 * Parse the VLM response into a structured object. The VLM may wrap the JSON
 * in markdown fences or add extra text, so we extract the first { ... } block.
 */
function parseVlmResponse(content: string): VlmExtractionResult {
  // Try direct parse first.
  try {
    const parsed = JSON.parse(content);
    return normalizeResult(parsed);
  } catch {
    /* fall through to regex extraction */
  }

  // Extract the first JSON object from the text.
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      return normalizeResult(parsed);
    } catch {
      /* fall through */
    }
  }

  return { medicines: [], rawText: content };
}

function normalizeResult(raw: unknown): VlmExtractionResult {
  if (!raw || typeof raw !== "object") return { medicines: [] };
  const obj = raw as Record<string, unknown>;
  const medicines = Array.isArray(obj.medicines) ? obj.medicines : [];
  const normalized: ExtractedMedicine[] = medicines
    .filter((m): m is Record<string, unknown> => typeof m === "object" && m !== null)
    .map((m) => ({
      name: String(m.name ?? "").trim(),
      strength: String(m.strength ?? "").trim(),
      dosage: String(m.dosage ?? "").trim(),
      frequency: String(m.frequency ?? "").trim(),
      times: Array.isArray(m.times)
        ? m.times.filter((t) => typeof t === "string" && /^\d{2}:\d{2}$/.test(t))
        : [],
      timeOfDay: Array.isArray(m.timeOfDay)
        ? m.timeOfDay.filter((t) =>
            ["Morning", "Afternoon", "Evening", "Night"].includes(String(t)),
          )
        : [],
      duration: String(m.duration ?? "").trim(),
      instructions: String(m.instructions ?? "").trim(),
      confidence: typeof m.confidence === "number" ? m.confidence : 0.5,
      uncertainFields: Array.isArray(m.uncertainFields)
        ? m.uncertainFields.filter((f) => typeof f === "string")
        : [],
    }))
    .filter((m) => m.name.length > 0);

  return {
    medicines: normalized,
    rawText: typeof obj.rawText === "string" ? obj.rawText : undefined,
  };
}

export async function POST(req: Request) {
  // ── Rate limit ───────────────────────────────────────────────────────────
  const ip = getClientIP(req);
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many scan requests. Please wait a moment.", medicines: [] },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  // ── Parse body ───────────────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body.", medicines: [] },
      { status: 400 },
    );
  }

  const { data, mimeType } = body as { data?: string; mimeType?: string };

  if (!data || typeof data !== "string") {
    return NextResponse.json(
      { ok: false, error: "Missing file data.", medicines: [] },
      { status: 400 },
    );
  }

  if (!mimeType || (!isImageType(mimeType) && !isPdfType(mimeType))) {
    return NextResponse.json(
      { ok: false, error: "Unsupported file type.", medicines: [] },
      { status: 400 },
    );
  }

  // Estimate size from base64 length (rough check).
  const approxBytes = Math.ceil((data.length * 3) / 4);
  if (approxBytes > MAX_FILE_SIZE) {
    return NextResponse.json(
      {
        ok: false,
        error: `File is too large. Maximum size is ${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB.`,
        medicines: [],
      },
      { status: 413 },
    );
  }

  // Build the data URL for the VLM.
  const isPdf = isPdfType(mimeType);
  const dataUrl = isPdf
    ? `data:application/pdf;base64,${data}`
    : `data:${mimeType};base64,${data}`;

  // ── Call VLM ─────────────────────────────────────────────────────────────
  try {
    const zai = await ZAI.create();

    const content: Array<Record<string, unknown>> = [
      { type: "text", text: EXTRACTION_PROMPT },
    ];

    if (isPdf) {
      content.push({ type: "file_url", file_url: { url: dataUrl } });
    } else {
      content.push({ type: "image_url", image_url: { url: dataUrl } });
    }

    const response = await zai.chat.completions.createVision({
      messages: [{ role: "user", content }],
      thinking: { type: "disabled" },
    });

    const rawContent = response.choices[0]?.message?.content ?? "";
    const parsed = parseVlmResponse(rawContent);

    const result: ScanPrescriptionResponse = {
      ok: true,
      medicines: parsed.medicines,
      rawText: parsed.rawText,
    };

    return NextResponse.json(result);
  } catch (error) {
    const err = error as { status?: number; message?: string; code?: string };
    console.error("[/api/scan-prescription] VLM error:", {
      status: err?.status,
      message: err?.message,
      code: err?.code,
    });

    // Categorize errors properly — don't show "clearer image" for API/auth errors.
    let friendly: string;
    const status = err?.status;

    if (err?.code === "ETIMEDOUT" || err?.code === "UND_ERR_CONNECT_TIMEOUT") {
      friendly = "The request timed out. Please try again.";
    } else if (err?.code === "fetch" || (err?.message && err.message.includes("fetch"))) {
      friendly = "Could not reach the AI vision service. Please check your connection and try again.";
    } else if (status === 401 || status === 403) {
      friendly = "AI service authentication failed. Please contact the administrator to configure the API key.";
    } else if (status === 429) {
      friendly = "The AI service is busy (rate limit). Please wait a moment and try again.";
    } else if (status && status >= 500) {
      friendly = "The AI vision service is temporarily unavailable. Please try again shortly.";
    } else if (status === 400) {
      friendly = "The image format is not supported by the AI service. Try a different image or PDF.";
    } else {
      // Only show "clearer image" for actual analysis failures where the API
      // returned a response but couldn't read the prescription.
      friendly = "Could not analyze the prescription. Please ensure the image is clear and well-lit, then try again.";
    }

    return NextResponse.json(
      {
        ok: false,
        error: friendly,
        medicines: [],
      },
      { status: status || 502 },
    );
  }
}

/** GET — health check. */
export async function GET() {
  return NextResponse.json({
    endpoint: "/api/scan-prescription",
    method: "POST",
    status: "ready",
    maxFileSize: `${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB`,
    acceptedTypes: [...ACCEPTED_IMAGE_TYPES, ACCEPTED_PDF_TYPE],
  });
}
