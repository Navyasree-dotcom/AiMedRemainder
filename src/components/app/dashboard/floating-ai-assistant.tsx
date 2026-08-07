"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { FloatingAIButton } from "./floating-ai-button";
import { FloatingChatPanel } from "./floating-chat-panel";
import { useChat } from "@/hooks/app/use-chat";

/**
 * Floating AI Assistant — renders the floating button (always visible for
 * logged-in users) and the morphing chat panel.
 *
 * State:
 * - `open`: whether the chat panel is expanded
 * - `unread`: count of assistant messages received while the panel was closed
 *
 * Behaviour:
 * - Clicking the button toggles the panel
 * - The panel closes on outside-click or Escape
 * - Opening the panel resets the unread count and focuses the textarea
 * - Idle animations pause while the panel is open
 * - The conversation persists across open/close toggles (useChat lives here)
 */
export function FloatingAIAssistant() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const completedRef = useRef(0);
  const lastSeenRef = useRef(0);

  const handleAssistantComplete = useCallback(() => {
    completedRef.current += 1;
    setUnread((prevUnread) => {
      // Only count as unread when the panel is closed.
      if (open) {
        lastSeenRef.current = completedRef.current;
        return 0;
      }
      return completedRef.current - lastSeenRef.current;
    });
  }, [open]);

  // useChat lives here so the conversation survives open/close cycles.
  const chat = useChat({ onAssistantMessageComplete: handleAssistantComplete });

  const handleToggle = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        lastSeenRef.current = completedRef.current;
        setUnread(0);
      }
      return next;
    });
  }, []);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Close on outside click (excluding the button itself).
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const container = containerRef.current;
      const btn = buttonRef.current;
      if (!container) return;
      if (container.contains(e.target as Node)) return;
      if (btn?.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Focus textarea when opening.
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => chat.textareaRef.current?.focus(), 320);
      return () => clearTimeout(t);
    }
  }, [open, chat.textareaRef]);

  return (
    <div ref={containerRef} className="pointer-events-none fixed inset-0 z-[60]">
      {/* Chat panel (positioned above the button) */}
      <div className="pointer-events-auto absolute bottom-24 right-6 [padding-right:env(safe-area-inset-right)]">
        <AnimatePresence>
          {open && (
            <FloatingChatPanel
              onClose={() => setOpen(false)}
              messages={chat.messages}
              input={chat.input}
              isStreaming={chat.isStreaming}
              isEmpty={chat.isEmpty}
              overLimit={chat.overLimit}
              initials={chat.initials}
              scrollRef={chat.scrollRef}
              textareaRef={chat.textareaRef}
              onInputChange={chat.setInput}
              onSend={() => chat.sendMessage(chat.input)}
              onStop={chat.stop}
              onSuggestion={chat.sendMessage}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Floating button */}
      <div className="pointer-events-auto absolute bottom-6 right-6 [padding-bottom:env(safe-area-inset-bottom)] [padding-right:env(safe-area-inset-right)]">
        <FloatingAIButton
          ref={buttonRef}
          open={open}
          onToggle={handleToggle}
          unreadCount={unread}
        />
      </div>
    </div>
  );
}
