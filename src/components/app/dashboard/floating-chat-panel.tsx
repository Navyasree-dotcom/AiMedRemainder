"use client";

import { type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/hooks/app/use-chat";
import { ChatPanel } from "./chat-panel";

interface FloatingChatPanelProps {
  onClose: () => void;
  // Chat state (owned by the parent so the conversation persists).
  messages: ChatMessage[];
  input: string;
  isStreaming: boolean;
  isEmpty: boolean;
  overLimit: boolean;
  initials: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  onSuggestion: (prompt: string) => void;
}

/**
 * Floating chat panel that morphs open from the bottom-right.
 *
 * The open/close animation uses scale + opacity (GPU-accelerated) anchored to
 * the bottom-right corner where the floating button lives — so it visually
 * "grows" from the button. Chat state is passed in from the parent so the
 * conversation persists across open/close toggles.
 */
export function FloatingChatPanel({
  onClose,
  messages,
  input,
  isStreaming,
  isEmpty,
  overLimit,
  initials,
  scrollRef,
  textareaRef,
  onInputChange,
  onSend,
  onStop,
  onSuggestion,
}: FloatingChatPanelProps) {
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 20 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: "bottom right" }}
      className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-glow"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border gradient-accent px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/20">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight">MediAssist AI</p>
            <p className="flex items-center gap-1 text-[11px] text-white/80">
              <Sparkles className="h-2.5 w-2.5" />
              Educational health guidance
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="h-8 w-8 rounded-lg text-white hover:bg-white/20 hover:text-white"
          aria-label="Close chat"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Body */}
      <div className="h-[60vh] w-[92vw] max-w-md">
        <ChatPanel
          messages={messages}
          input={input}
          isStreaming={isStreaming}
          isEmpty={isEmpty}
          overLimit={overLimit}
          initials={initials}
          scrollRef={scrollRef}
          textareaRef={textareaRef}
          onInputChange={onInputChange}
          onKeyDown={handleKeyDown}
          onSend={onSend}
          onStop={onStop}
          onSuggestion={onSuggestion}
          compact
        />
      </div>
    </motion.div>
  );
}
