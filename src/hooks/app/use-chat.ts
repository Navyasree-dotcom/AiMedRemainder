"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useAppStore } from "@/lib/app/store";
import {
  MAX_MESSAGE_LENGTH,
  type ChatMessageInput,
} from "@/lib/app/ai-chat";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  streaming?: boolean;
  error?: boolean;
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export interface UseChatOptions {
  /** Called whenever a new assistant message finishes (for unread tracking). */
  onAssistantMessageComplete?: () => void;
}

/**
 * Reusable chat controller — manages messages, streaming, input, and abort.
 *
 * Shared between the full-page AI Assistant view and the floating chat widget
 * so both have identical behaviour. State is per-instance (not global) so each
 * consumer owns its own conversation.
 */
export function useChat(options: UseChatOptions = {}) {
  const currentUser = useAppStore((s) => s.currentUser);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { onAssistantMessageComplete } = options;

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Auto-resize textarea.
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [input]);

  const isEmpty = messages.length === 0;

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: ChatMessage = {
        id: uid(),
        role: "user",
        content: trimmed,
        createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: uid(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        streaming: true,
      };

      const newMessages = [...messages, userMsg];
      setMessages([...newMessages, assistantMsg]);
      setInput("");
      setIsStreaming(true);

      const history: ChatMessageInput[] = [...newMessages]
        .filter((m) => !m.error)
        .map((m) => ({ role: m.role, content: m.content }));

      const controller = new AbortController();
      abortRef.current = controller;

      let completed = false;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errorMsg = "Failed to get a response. Please try again.";
          try {
            const data = await response.json();
            if (data?.error) errorMsg = data.error;
          } catch {
            /* keep default */
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id
                ? { ...m, content: errorMsg, streaming: false, error: true }
                : m,
            ),
          );
          setIsStreaming(false);
          return;
        }

        if (!response.body) {
          throw new Error("No response body received from the server.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let receivedAny = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine.startsWith("data:")) continue;

            const data = trimmedLine.slice(5).trim();
            if (data === "[DONE]") continue;

            try {
              const event = JSON.parse(data);
              if (event.type === "delta") {
                receivedAny = true;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id
                      ? { ...m, content: m.content + event.content }
                      : m,
                  ),
                );
              } else if (event.type === "done") {
                completed = true;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id ? { ...m, streaming: false } : m,
                  ),
                );
              } else if (event.type === "error") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id
                      ? {
                          ...m,
                          content: event.content,
                          streaming: false,
                          error: true,
                        }
                      : m,
                  ),
                );
              }
            } catch {
              /* skip malformed event */
            }
          }
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? {
                  ...m,
                  streaming: false,
                  // Preserve any error content already set by an error event.
                  // Only show the "no response" fallback if nothing was received
                  // AND no error was already captured.
                  content:
                    receivedAny || m.error
                      ? m.content
                      : "No response was received. Please try again.",
                  error: receivedAny ? m.error : true,
                }
              : m,
          ),
        );
        if (receivedAny && !completed) completed = true;
      } catch (err) {
        const e = err as { name?: string };
        if (e?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id
                ? {
                    ...m,
                    streaming: false,
                    content:
                      m.content ||
                      "Request stopped. Type a new message to continue.",
                  }
                : m,
            ),
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id
                ? {
                    ...m,
                    content:
                      "Network error: could not reach the server. Please check your connection and try again.",
                    streaming: false,
                    error: true,
                  }
                : m,
            ),
          );
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
        if (completed) onAssistantMessageComplete?.();
      }
    },
    [messages, isStreaming, onAssistantMessageComplete],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearChat = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setMessages([]);
  }, []);

  const newConversation = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setMessages([]);
    textareaRef.current?.focus();
  }, []);

  const initials = (currentUser?.name ?? "User")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const overLimit = input.length > MAX_MESSAGE_LENGTH;

  return {
    messages,
    setMessages,
    input,
    setInput,
    isStreaming,
    isEmpty,
    overLimit,
    initials,
    scrollRef,
    textareaRef,
    sendMessage,
    stop,
    clearChat,
    newConversation,
  };
}

export { MAX_MESSAGE_LENGTH };
