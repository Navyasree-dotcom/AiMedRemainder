import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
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
 * Secure backend endpoint that proxies requests to Google Gemini API.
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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[/api/chat] GEMINI_API_KEY is not set in production environment.");
    return NextResponse.json(
      {
        error:
          "The AI assistant is not configured. The server administrator must set the GEMINI_API_KEY environment variable.",
      },
      { status: 503 },
    );
  }
  console.log("[/api/chat] GEMINI_API_KEY is configured and available.");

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

  // ── 4. Call Gemini API (streaming) ──────────────────────────────────────
  const requestedModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const FALLBACK_MODELS = [
    "gemini-2.0-flash",
    "gemini-1.5-pro",
    "gemini-1.5-flash",
  ];
  
  // Ensure requested model is in fallback list, or add it as primary
  const modelsToTry = requestedModel !== DEFAULT_MODEL 
    ? [requestedModel, ...FALLBACK_MODELS]
    : FALLBACK_MODELS;
  
  console.log(`[/api/chat] Requested model: ${requestedModel}, fallback models available: ${FALLBACK_MODELS.join(", ")}`);
  
  const genAI = new GoogleGenerativeAI(apiKey);
  let model = modelsToTry[0];
  let geminiModel = genAI.getGenerativeModel({ model });
  console.log(`[/api/chat] Starting with model: ${model}`);

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        controller.enqueue(encoder.encode(sseEncode(event)));
      };

      (async () => {
        try {
          // Convert chat history to Gemini format
          const contents = trimmed.map((m) => ({
            role: m.role === "user" ? "user" : "model",
            parts: [{ text: m.content }],
          }));

          console.log(
            `[/api/chat] Sending request with ${contents.length} messages to Gemini using model: ${model}`
          );
          console.log(`[/api/chat] System prompt: ${SYSTEM_PROMPT.substring(0, 100)}...`);

          // Stream the response from Gemini
          const result = await geminiModel.generateContentStream({
            contents,
            systemInstruction: SYSTEM_PROMPT,
            generationConfig: {
              maxOutputTokens: MAX_OUTPUT_TOKENS,
            },
          });

          console.log(`[/api/chat] Stream started successfully with model ${model}`);

          // Process the stream
          for await (const chunk of result.stream) {
            if (chunk.candidates?.[0]?.content?.parts?.[0]?.text) {
              const text = chunk.candidates[0].content.parts[0].text;
              console.log(
                `[/api/chat] Received chunk (${text.length} chars): ${text.substring(0, 50)}...`
              );
              send({ type: "delta", content: text });
            }
          }

          // Get final response for validation
          const finalResponse = await result.response;
          console.log(
            `[/api/chat] Stream completed successfully. Model: ${model}, Output tokens: ${finalResponse.usageMetadata?.outputTokens}`
          );

          send({ type: "done" });
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (err: unknown) {
        const error = err as {
          status?: number;
          statusCode?: number;
          message?: string;
          code?: string;
          toString?: () => string;
          error?: any;
          response?: { status?: number; data?: any };
        };
        
        // Extract actual HTTP status from various error formats
        const httpStatus = 
          error?.status || 
          error?.statusCode || 
          error?.response?.status || 
          500;
        
        const errorMessage = error?.message || String(err);
        
        console.error("[/api/chat] Gemini API error - Complete Diagnostic:", {
          httpStatus,
          message: errorMessage,
          code: error?.code,
          errorObject: JSON.stringify(error?.error || error?.response?.data),
          fullErrorString: String(err),
          errorName: (err as any)?.name,
          errorKeys: Object.keys(err as Record<string, unknown>),
          isQuotaError: errorMessage.includes("quota") || errorMessage.includes("429") || httpStatus === 429,
          isAuthError: errorMessage.includes("API key") || errorMessage.includes("401") || httpStatus === 401,
          isPermissionError: errorMessage.includes("403") || httpStatus === 403,
        });

        let friendly: string;
        let shouldRetry = false;

        if (
          error?.code === "ETIMEDOUT" ||
          error?.code === "UND_ERR_CONNECT_TIMEOUT"
        ) {
          friendly = "The request timed out. Please try again.";
          shouldRetry = true;
        } else if (httpStatus === 401 || errorMessage.includes("API key") || errorMessage.includes("UNAUTHENTICATED")) {
          friendly =
            "API Authentication failed. The API key may be invalid or expired. Please contact the administrator.";
        } else if (httpStatus === 403 || errorMessage.includes("PERMISSION_DENIED")) {
          friendly =
            "API permission denied. The configured API key does not have permission to access this model. Please contact the administrator.";
        } else if (httpStatus === 429 || errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
          friendly = `The Gemini API quota has been exceeded. Please wait a moment and try again. (Rate limit)`;
          shouldRetry = true;
        } else if (httpStatus === 404 || errorMessage.includes("NOT_FOUND") || errorMessage.includes("Model not found")) {
          friendly = `The model "${model}" is not available. Supported models: gemini-2.0-flash, gemini-1.5-pro, gemini-1.5-flash`;
        } else if (httpStatus >= 500) {
          friendly =
            "The AI service is temporarily unavailable. Please try again shortly.";
          shouldRetry = true;
        } else if (
          errorMessage.includes("INVALID_ARGUMENT") ||
          errorMessage.includes("invalid") ||
          errorMessage.includes("Bad Request")
        ) {
          friendly =
            "The request format was invalid. Please contact the administrator with the error details.";
        } else {
          // Show actual error in development for debugging
          const isDev = process.env.NODE_ENV === "development";
          friendly = isDev 
            ? `Error: ${errorMessage || "Unknown error"}. HTTP Status: ${httpStatus}`
            : "Something went wrong contacting the AI service. Please try again.";
        }

          console.log(`[/api/chat] Sending error to client: ${friendly} (Retry: ${shouldRetry})`);
          send({ type: "error", content: friendly });
          controller.close();
        }
      })();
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
  const isConfigured = Boolean(process.env.GEMINI_API_KEY);
  console.log(
    `[/api/chat GET] Health check - configured: ${isConfigured}, model: ${process.env.GEMINI_MODEL || DEFAULT_MODEL}`
  );
  return NextResponse.json({
    endpoint: "/api/chat",
    method: "POST",
    status: "ready",
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    configured: isConfigured,
    provider: "Google Gemini",
  });
}
