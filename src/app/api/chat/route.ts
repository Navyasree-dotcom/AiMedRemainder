import { NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";
import {
  SYSTEM_PROMPT,
  MAX_HISTORY_MESSAGES,
  MAX_OUTPUT_TOKENS,
  REQUEST_TIMEOUT_MS,
  validateChatBody,
  type ChatMessageInput,
  type ChatStreamEvent,
} from "@/lib/app/ai-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/chat
 *
 * Secure backend endpoint that proxies requests to the Gemini-powered
 * z-ai-web-dev-sdk. The API key is handled internally by the SDK (loaded
 * from the platform config file) — it is NEVER exposed to the client.
 *
 * Returns the AI response as a single JSON object (non-streaming for
 * maximum reliability). The frontend shows a typing indicator while waiting.
 */

// ── Basic in-memory rate limiting (per IP) ──────────────────────────────────
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 20; // 20 requests / minute / IP
const requestTimestamps = new Map<string, number[]>();

function rateLimit(ip: string): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (requestTimestamps.get(ip) ?? []).filter((t) => t > cutoff);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterMs = oldest + RATE_LIMIT_WINDOW_MS - now;
    return { ok: false, retryAfterMs: Math.max(retryAfterMs, 1000) };
  }

  recent.push(now);
  requestTimestamps.set(ip, recent);
  return { ok: true, retryAfterMs: 0 };
}

function getClientIP(req: Request): string {
  const xf = req.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0].trim();
  const xr = req.headers.get("x-real-ip");
  if (xr) return xr.trim();
  return "unknown";
}

export async function POST(req: Request) {
  // ── 1. Rate limit ─────────────────────────────────────────────────────────
  const ip = getClientIP(req);
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down and try again shortly." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) } },
    );
  }

  // ── 2. Parse & validate body ──────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const validationError = validateChatBody(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const { messages } = body as { messages: ChatMessageInput[] };

  // Trim history to the most recent N messages.
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);

  // ── 3. Initialize the ZAI SDK ────────────────────────────────────────────
  let zai: ZAI;
  try {
    zai = await ZAI.create();
  } catch (err) {
    console.error("[/api/chat] SDK initialization failed:", err);
    return NextResponse.json(
      { error: "The AI service is not configured. Please contact the administrator." },
      { status: 503 },
    );
  }

  // ── 4. Call the Gemini-powered API ───────────────────────────────────────
  try {
    // Build the messages array with the system prompt prepended.
    const apiMessages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      ...trimmed.map((m) => ({ role: m.role, content: m.content })),
    ];

    const completion = await zai.chat.completions.create({
      messages: apiMessages,
      thinking: { type: "disabled" },
      max_tokens: MAX_OUTPUT_TOKENS,
    });

    const responseContent = completion.choices[0]?.message?.content;

    if (!responseContent) {
      console.error("[/api/chat] Empty response from AI service");
      return NextResponse.json(
        { error: "The AI service returned an empty response. Please try again." },
        { status: 502 },
      );
    }

    // Return the full response as JSON (non-streaming for reliability).
    return NextResponse.json({
      ok: true,
      content: responseContent,
    });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string; code?: string };
    console.error("[/api/chat] AI service error:", {
      status: error?.status,
      message: error?.message,
      code: error?.code,
    });

    // Categorize the error properly — don't show generic messages.
    let friendly: string;
    const status = error?.status;

    if (error?.code === "ETIMEDOUT" || error?.code === "UND_ERR_CONNECT_TIMEOUT") {
      friendly = "The request timed out. Please try again.";
    } else if (status === 401 || status === 403) {
      friendly = "The AI service rejected the API key. Please contact the administrator.";
    } else if (status === 429) {
      friendly = "The AI service is busy (rate limit). Please wait a moment and try again.";
    } else if (status && status >= 500) {
      friendly = "The AI service is temporarily unavailable. Please try again shortly.";
    } else {
      friendly = "Something went wrong while contacting the AI service. Please try again.";
    }

    return NextResponse.json({ error: friendly }, { status: status || 500 });
  }
}

/** GET — health check. */
export async function GET() {
  let configured = false;
  try {
    await ZAI.create();
    configured = true;
  } catch {
    configured = false;
  }

  return NextResponse.json({
    endpoint: "/api/chat",
    method: "POST",
    status: "ready",
    configured,
    provider: "Gemini (z-ai-web-dev-sdk)",
  });
}
