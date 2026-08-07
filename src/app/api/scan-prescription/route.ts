import { NextResponse } from "next/server";
import {
  MAX_FILE_SIZE,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_PDF_TYPE,
  isImageType,
  isPdfType,
  type ExtractedMedicine,
  type ScanPrescriptionResponse,
} from "@/lib/app/prescription-scanner";
import { geminiVision, isGeminiConfigured } from "@/lib/app/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/scan-prescription
 *
 * Accepts a base64-encoded image or PDF of a prescription, sends it to
 * Google Gemini Vision (or Z.ai SDK fallback), and returns structured
 * medicine data.
 *
 * Security:
 * - GEMINI_API_KEY is read ONLY on the server — never exposed to the client.
 * - File size and type are validated.
 * - Rate limiting (10 requests / minute / IP).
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

// ── Extraction prompt ────────────────────────────────────────────────────────
const EXTRACTION_PROMPT = `You are a medical prescription analysis assistant. Analyze the prescription image or document provided and extract ALL medicines mentioned.

For each medicine, extract:
- name: The medicine brand or generic name
- strength: The strength with unit (e.g., "500 mg", "5 ml")
- dosage: The dose to take (e.g., "1 tablet", "2 teaspoons")
- frequency: How often to take it (e.g., "Once daily", "Twice daily", "Three times daily")
- times: Array of reminder times in 24-hour HH:MM format. Derive from frequency.
- timeOfDay: Array from: "Morning", "Afternoon", "Evening", "Night"
- duration: Treatment duration (e.g., "7 days"). Empty if not specified.
- instructions: Special instructions (e.g., "After meals"). Empty if none.
- confidence: Your confidence 0.0-1.0 for this medicine.
- uncertainFields: Array of field names where you are unsure.

If a field cannot be read clearly, use "Needs verification" instead of inventing a value.

IMPORTANT: Return ONLY the raw JSON object. Do NOT wrap it in markdown code fences (no \`\`\`json). Do NOT add any explanation text before or after the JSON. Start with { and end with }.

Return ONLY a JSON object:
{
  "medicines": [ ... ],
  "rawText": "all visible text"
}`;

interface VlmExtractionResult {
  medicines: ExtractedMedicine[];
  rawText?: string;
}

function parseVlmResponse(content: string): VlmExtractionResult {
  // Strip markdown code fences if present (```json ... ``` or ``` ... ```).
  let cleanContent = content.trim();
  const fenceMatch = cleanContent.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleanContent = fenceMatch[1].trim();
  }

  // Try direct parse first.
  try {
    return normalizeResult(JSON.parse(cleanContent));
  } catch {
    /* fall through */
  }

  // Extract the first balanced JSON object from the text.
  const jsonStr = extractFirstJsonObject(cleanContent);
  if (jsonStr) {
    try {
      return normalizeResult(JSON.parse(jsonStr));
    } catch {
      /* fall through */
    }
  }

  // Last resort: try the original content.
  const jsonStr2 = extractFirstJsonObject(content);
  if (jsonStr2) {
    try {
      return normalizeResult(JSON.parse(jsonStr2));
    } catch {
      /* fall through */
    }
  }

  return { medicines: [], rawText: content };
}

/**
 * Extract the first balanced JSON object from a string.
 * Handles nested braces (e.g., arrays of objects inside the root object).
 */
function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (ch === "\\") {
      escape = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return null;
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
      { ok: false, error: "Too many scan requests. Please wait.", medicines: [] },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  // ── Parse & validate body ────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body.", medicines: [] }, { status: 400 });
  }

  const { data, mimeType } = body as { data?: string; mimeType?: string };

  if (!data || typeof data !== "string") {
    return NextResponse.json({ ok: false, error: "Missing file data.", medicines: [] }, { status: 400 });
  }

  if (!mimeType || (!isImageType(mimeType) && !isPdfType(mimeType))) {
    return NextResponse.json({ ok: false, error: "Unsupported file type. Use JPG, PNG, WebP, or PDF.", medicines: [] }, { status: 400 });
  }

  const approxBytes = Math.ceil((data.length * 3) / 4);
  if (approxBytes > MAX_FILE_SIZE) {
    return NextResponse.json(
      { ok: false, error: `File too large. Max ${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB.`, medicines: [] },
      { status: 413 },
    );
  }

  const isPdf = isPdfType(mimeType);
  const dataUrl = isPdf
    ? `data:application/pdf;base64,${data}`
    : `data:${mimeType};base64,${data}`;

  // ── Call Gemini Vision ────────────────────────────────────────────────────
  const result = await geminiVision(EXTRACTION_PROMPT, dataUrl, isPdf);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, medicines: [] },
      { status: result.status || 502 },
    );
  }

  const parsed = parseVlmResponse(result.content);

  const response: ScanPrescriptionResponse = {
    ok: true,
    medicines: parsed.medicines,
    rawText: parsed.rawText,
  };

  return NextResponse.json(response);
}

/** GET — health check. */
export async function GET() {
  return NextResponse.json({
    endpoint: "/api/scan-prescription",
    method: "POST",
    status: "ready",
    configured: isGeminiConfigured(),
    provider: "Gemini",
    maxFileSize: `${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB`,
    acceptedTypes: [...ACCEPTED_IMAGE_TYPES, ACCEPTED_PDF_TYPE],
  });
}
