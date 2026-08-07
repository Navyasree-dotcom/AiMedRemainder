import { NextResponse } from "next/server";
import {
  SYSTEM_PROMPT,
  MAX_HISTORY_MESSAGES,
  MAX_OUTPUT_TOKENS,
  validateChatBody,
  type ChatMessageInput,
} from "@/lib/app/ai-chat";
import { geminiChat, isGeminiConfigured } from "@/lib/app/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/chat
 *
 * Secure backend endpoint that calls Google Gemini (or Z.ai SDK fallback).
 * The GEMINI_API_KEY is read ONLY on the server — never exposed to the client.
 */

// ── Rate limiting ────────────────────────────────────────────────────────────
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const requestTimestamps = new Map<string, number[]>();

function rateLimit(ip: string): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (requestTimestamps.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= RATE_LIMIT_MAX) {
    return { ok: false, retryAfterMs: recent[0] + RATE_LIMIT_WINDOW_MS - now };
  }
  recent.push(now);
  requestTimestamps.set(ip, recent);
  return { ok: true, retryAfterMs: 0 };
}

function getClientIP(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function POST(req: Request) {
  // ── Rate limit ───────────────────────────────────────────────────────────
  const ip = getClientIP(req);
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) } },
    );
  }

  // ── Parse & validate ──────────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validationError = validateChatBody(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const { messages } = body as { messages: ChatMessageInput[] };
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);

  // ── Build messages with system prompt ─────────────────────────────────────
  const apiMessages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    ...trimmed.map((m) => ({ role: m.role, content: m.content })),
  ];

  // ── Call Gemini ───────────────────────────────────────────────────────────
  const result = await geminiChat(apiMessages, { maxTokens: MAX_OUTPUT_TOKENS });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || "Failed to get a response." },
      { status: result.status || 502 },
    );
  }

  if (!result.content) {
    return NextResponse.json(
      { error: "The AI service returned an empty response. Please try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, content: result.content });
}

/** GET — health check (never exposes the key). */
export async function GET() {
  return NextResponse.json({
    endpoint: "/api/chat",
    method: "POST",
    status: "ready",
    configured: isGeminiConfigured(),
    provider: "Gemini",
  });
}
