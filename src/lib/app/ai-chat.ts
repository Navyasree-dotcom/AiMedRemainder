/**
 * Shared AI chat types, constants, and validation.
 *
 * These are used by both the backend API route and the frontend chat page so
 * the contract stays in sync.
 */

/** The MediAssist AI system prompt — applied to every request. */
export const SYSTEM_PROMPT = `You are MediAssist AI, the intelligent assistant inside AI Medicine Reminder.

Help users understand medications, organize medicine schedules, explain general health topics, answer questions about the application, and encourage safe medication habits.

Never claim to be a doctor.
Do not diagnose diseases.
Do not prescribe medications.
Provide educational information only.

If users describe a possible emergency, advise them to seek immediate medical care.

Always be polite, professional, concise, and helpful.`;

/**
 * Default model. Gemini 2.0 Flash is used unless overridden by the GEMINI_MODEL env var.
 * Kept configurable so the same codebase works with any Gemini model.
 */
export const DEFAULT_MODEL = "gemini-2.0-flash";

/** Maximum number of prior messages sent to the API (keeps token usage bounded). */
export const MAX_HISTORY_MESSAGES = 20;

/** Maximum characters allowed in a single user message. */
export const MAX_MESSAGE_LENGTH = 4000;

/** Maximum output tokens the model may generate. */
export const MAX_OUTPUT_TOKENS = 2048;

/** Request timeout in milliseconds. */
export const REQUEST_TIMEOUT_MS = 60_000;

export type ChatRole = "user" | "assistant";

export interface ChatMessageInput {
  role: ChatRole;
  content: string;
}

export interface ChatRequestBody {
  messages: ChatMessageInput[];
}

/** SSE event shapes streamed from the backend to the frontend. */
export type ChatStreamEvent =
  | { type: "delta"; content: string }
  | { type: "done" }
  | { type: "error"; content: string };

/** Suggested prompts shown on the empty-state screen. */
export const SUGGESTED_PROMPTS: string[] = [
  "What medicines should I take after food?",
  "What should I do if I miss a dose?",
  "Explain paracetamol.",
  "How do reminders work?",
];

/**
 * Validate an incoming chat request body.
 * Returns an error string if invalid, or null if valid.
 */
export function validateChatBody(body: unknown): string | null {
  if (!body || typeof body !== "object") return "Request body must be a JSON object.";

  const { messages } = body as Partial<ChatRequestBody>;
  if (!Array.isArray(messages)) return "`messages` must be an array.";
  if (messages.length === 0) return "`messages` must not be empty.";

  for (const [i, msg] of messages.entries()) {
    if (!msg || typeof msg !== "object") return `Message ${i} must be an object.`;
    const { role, content } = msg as Partial<ChatMessageInput>;
    if (role !== "user" && role !== "assistant")
      return `Message ${i} has an invalid role. Only "user" and "assistant" are allowed.`;
    if (typeof content !== "string" || content.trim().length === 0)
      return `Message ${i} must have non-empty string content.`;
    if (content.length > MAX_MESSAGE_LENGTH)
      return `Message ${i} exceeds the maximum length of ${MAX_MESSAGE_LENGTH} characters.`;
  }

  return null;
}
