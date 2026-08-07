import "server-only";

/**
 * Unified Gemini service — the SINGLE AI implementation for the entire app.
 *
 * Both the AI Assistant (/api/chat) and Prescription Scanner (/api/scan-prescription)
 * use this file. There is no separate OpenAI or legacy implementation.
 *
 * Authentication:
 * - If GEMINI_API_KEY is set → calls Google's Gemini OpenAI-compatible endpoint directly.
 * - Otherwise → falls back to the z-ai-web-dev-sdk (Z.ai platform, Gemini-powered).
 *
 * The API key is read ONLY on the server and NEVER exposed to the client.
 */

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_VISION_MODEL = "gemini-2.0-flash";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface VisionContentItem {
  type: "text" | "image_url" | "file_url";
  text?: string;
  image_url?: { url: string };
  file_url?: { url: string };
}

interface VisionMessage {
  role: "user";
  content: VisionContentItem[];
}

/** Check whether GEMINI_API_KEY is configured. */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** Log diagnostics (never prints the actual key). */
export function logDiagnostics(route: string): void {
  const key = process.env.GEMINI_API_KEY;
  console.log(`[${route}] Gemini diagnostics:`, {
    GEMINI_API_KEY_set: Boolean(key),
    GEMINI_API_KEY_length: key ? key.length : 0,
    GEMINI_API_KEY_prefix: key ? key.slice(0, 6) + "..." : "(not set)",
    using: key ? "Google Gemini (direct)" : "Z.ai platform SDK (fallback)",
  });
}

/**
 * Send a text chat completion to Gemini.
 *
 * Used by: /api/chat (MediAssist AI Assistant)
 */
export async function geminiChat(
  messages: ChatMessage[],
  options?: { maxTokens?: number },
): Promise<{ ok: boolean; content: string; error?: string; status?: number }> {
  const key = process.env.GEMINI_API_KEY;
  logDiagnostics("/api/chat");

  // ── Path A: Google Gemini direct API ─────────────────────────────────────
  if (key) {
    try {
      const res = await fetch(`${GEMINI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: GEMINI_MODEL,
          messages,
          max_tokens: options?.maxTokens ?? 2048,
        }),
      });

      if (!res.ok) {
        const errorBody = await res.text();
        console.error("[gemini] Chat API error:", res.status, errorBody.slice(0, 300));
        return {
          ok: false,
          content: "",
          error: categorizeError(res.status, errorBody),
          status: res.status,
        };
      }

      const data = await res.json();
      const content = data.choices?.[0]?.message?.content ?? "";
      return { ok: true, content };
    } catch (err) {
      console.error("[gemini] Chat fetch error:", err);
      return {
        ok: false,
        content: "",
        error: "Could not reach the Gemini API. Please check your connection.",
      };
    }
  }

  // ── Path B: Z.ai SDK fallback ─────────────────────────────────────────────
  try {
    const ZAI = (await import("z-ai-web-dev-sdk")).default;
    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages,
      thinking: { type: "disabled" },
    });
    const content = completion.choices[0]?.message?.content ?? "";
    return { ok: true, content };
  } catch (err) {
    console.error("[gemini] SDK fallback error:", err);
    return {
      ok: false,
      content: "",
      error: "The AI service is not configured. Set GEMINI_API_KEY or configure the Z.ai SDK.",
    };
  }
}

/**
 * Send a vision (image/PDF) analysis request to Gemini.
 *
 * Used by: /api/scan-prescription (Prescription Scanner)
 */
export async function geminiVision(
  prompt: string,
  dataUrl: string,
  isPdf: boolean,
): Promise<{ ok: boolean; content: string; error?: string; status?: number }> {
  const key = process.env.GEMINI_API_KEY;
  logDiagnostics("/api/scan-prescription");

  // ── Path A: Google Gemini direct API ─────────────────────────────────────
  if (key) {
    const content: VisionContentItem[] = [{ type: "text", text: prompt }];
    if (isPdf) {
      content.push({ type: "file_url", file_url: { url: dataUrl } });
    } else {
      content.push({ type: "image_url", image_url: { url: dataUrl } });
    }

    try {
      const res = await fetch(`${GEMINI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: GEMINI_VISION_MODEL,
          messages: [{ role: "user", content }],
          max_tokens: 4096,
        }),
      });

      if (!res.ok) {
        const errorBody = await res.text();
        console.error("[gemini] Vision API error:", res.status, errorBody.slice(0, 300));
        return {
          ok: false,
          content: "",
          error: categorizeError(res.status, errorBody),
          status: res.status,
        };
      }

      const data = await res.json();
      const content_text = data.choices?.[0]?.message?.content ?? "";
      return { ok: true, content: content_text };
    } catch (err) {
      console.error("[gemini] Vision fetch error:", err);
      return {
        ok: false,
        content: "",
        error: "Could not reach the Gemini Vision API. Please check your connection.",
      };
    }
  }

  // ── Path B: Z.ai SDK fallback ─────────────────────────────────────────────
  try {
    const ZAI = (await import("z-ai-web-dev-sdk")).default;
    const zai = await ZAI.create();
    const visionContent: VisionContentItem[] = [{ type: "text", text: prompt }];
    if (isPdf) {
      visionContent.push({ type: "file_url", file_url: { url: dataUrl } });
    } else {
      visionContent.push({ type: "image_url", image_url: { url: dataUrl } });
    }

    const response = await zai.chat.completions.createVision({
      messages: [{ role: "user", content: visionContent }],
      thinking: { type: "disabled" },
    });
    const content = response.choices[0]?.message?.content ?? "";
    return { ok: true, content };
  } catch (err) {
    console.error("[gemini] SDK vision fallback error:", err);
    return {
      ok: false,
      content: "",
      error: "The AI vision service is not configured. Set GEMINI_API_KEY.",
    };
  }
}

/** Categorize HTTP error codes into user-friendly messages. */
function categorizeError(status: number, body: string): string {
  if (status === 400) {
    if (body.includes("API key")) return "Invalid Gemini API key. Please check GEMINI_API_KEY.";
    return "The request format is not supported. Try a different image or PDF.";
  }
  if (status === 401 || status === 403) {
    return "Gemini API authentication failed. Please check GEMINI_API_KEY.";
  }
  if (status === 429) {
    return "Gemini API rate limit or quota exceeded. Please wait and try again.";
  }
  if (status >= 500) {
    return "The Gemini service is temporarily unavailable. Please try again shortly.";
  }
  return "An unexpected error occurred. Please try again.";
}
