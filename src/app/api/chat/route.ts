import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  SYSTEM_PROMPT,
  DEFAULT_MODEL,
  MAX_HISTORY_MESSAGES,
  MAX_OUTPUT_TOKENS,
  REQUEST_TIMEOUT_MS,
  validateChatBody,
  type ChatMessageInput,
  type ChatStreamEvent,
} from "@/lib/app/ai-chat";

export const runtime = "nodejs";
// Always run dynamically — we read env vars and stream.
export const dynamic = "force-dynamic";

/**
 * POST /api/chat
 *
 * Secure backend endpoint that proxies requests to OpenAI's Responses API.
 * The API key never leaves the server. The frontend talks only to this route.
 *
 * Returns a Server-Sent Events (SSE) stream of text deltas.
 */

// ── Basic in-memory rate limiting (per IP) ──────────────────────────────────
// Simple sliding-window limiter. Resets on serverless cold starts, which is
// acceptable for basic abuse prevention. For production at scale, use Upstash
// Redis or Vercel KV.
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

function sseEncode(event: ChatStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: Request) {
  // ── 1. Validate API key presence ─────────────────────────────────────────
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("[/api/chat] OPENAI_API_KEY is not set.");
    return NextResponse.json(
      {
        error:
          "The AI assistant is not configured. The server administrator must set the OPENAI_API_KEY environment variable.",
      },
      { status: 503 },
    );
  }

  // ── 2. Rate limit ─────────────────────────────────────────────────────────
  const ip = getClientIP(req);
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return NextResponse.json(
      {
        error: "Too many requests. Please slow down and try again shortly.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) },
      },
    );
  }

  // ── 3. Parse & validate body ──────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const validationError = validateChatBody(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const { messages } = body as { messages: ChatMessageInput[] };

  // Trim history to the most recent N messages to bound token usage.
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);

  // ── 4. Call OpenAI Responses API (streaming) ──────────────────────────────
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  const openai = new OpenAI({
    apiKey,
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 0, // we handle errors ourselves
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        controller.enqueue(encoder.encode(sseEncode(event)));
      };

      try {
        const responseStream = await openai.responses.create({
          model,
          instructions: SYSTEM_PROMPT,
          input: trimmed.map((m) => ({ role: m.role, content: m.content })),
          stream: true,
          max_output_tokens: MAX_OUTPUT_TOKENS,
        });

        for await (const event of responseStream) {
          // Text delta — forward to the client.
          if (event.type === "response.output_text.delta") {
            send({ type: "delta", content: event.delta });
          }
          // Stream finished successfully.
          else if (event.type === "response.completed") {
            send({ type: "done" });
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
            return;
          }
          // Explicit error event from OpenAI.
          else if (event.type === "response.failed" || event.type === "response.error") {
            const errMsg =
              (event as { error?: { message?: string } }).error?.message ||
              "The AI service returned an error.";
            send({ type: "error", content: errMsg });
            controller.close();
            return;
          }
        }

        // If the stream ended without a completion event, close gracefully.
        send({ type: "done" });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err: unknown) {
        const error = err as { status?: number; message?: string; code?: string };
        console.error("[/api/chat] OpenAI error:", error);

        let friendly: string;
        const status = error?.status;

        if (error?.code === "ETIMEDOUT" || error?.code === "UND_ERR_CONNECT_TIMEOUT") {
          friendly = "The request timed out. Please try again.";
        } else if (status === 401) {
          friendly = "The AI service rejected the API key. Please contact the administrator.";
        } else if (status === 403) {
          friendly =
            "The AI service is not available in this region. This is a restriction imposed by the AI provider and is not a problem with your configuration. The assistant will work when accessed from a supported region.";
        } else if (status === 429) {
          friendly = "The AI service is busy (rate limit). Please wait a moment and try again.";
        } else if (status === 404) {
          friendly = `The model "${model}" is not available. Please contact the administrator to configure a valid model.`;
        } else if (status && status >= 500) {
          friendly = "The AI service is temporarily unavailable. Please try again shortly.";
        } else {
          friendly = "Something went wrong while contacting the AI service. Please try again.";
        }

        send({ type: "error", content: friendly });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // disable proxy buffering
    },
  });
}

/** GET handler — simple health check so the route is discoverable. */
export async function GET() {
  return NextResponse.json({
    endpoint: "/api/chat",
    method: "POST",
    status: "ready",
    model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
    configured: Boolean(process.env.OPENAI_API_KEY),
  });
}
