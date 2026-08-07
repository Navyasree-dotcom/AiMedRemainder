"use client";

import {
  useState,
  type KeyboardEvent,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Send,
  Square,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SUGGESTED_PROMPTS, MAX_MESSAGE_LENGTH } from "@/lib/app/ai-chat";
import { MarkdownRenderer } from "@/components/app/dashboard/markdown-renderer";
import type { ChatMessage } from "@/hooks/app/use-chat";
import { cn } from "@/lib/utils";

interface ChatPanelProps {
  messages: ChatMessage[];
  input: string;
  isStreaming: boolean;
  isEmpty: boolean;
  overLimit: boolean;
  initials: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onInputChange: (v: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onStop: () => void;
  onSuggestion: (prompt: string) => void;
  /** When true, renders the compact header used by the floating widget. */
  compact?: boolean;
}

/**
 * Presentational chat body shared by the full-page AI Assistant view and the
 * floating chat widget. Contains only UI — all state lives in useChat.
 */
export function ChatPanel({
  messages,
  input,
  isStreaming,
  isEmpty,
  overLimit,
  initials,
  scrollRef,
  textareaRef,
  onInputChange,
  onKeyDown,
  onSend,
  onStop,
  onSuggestion,
  compact = false,
}: ChatPanelProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Messages / Empty state */}
      <div
        ref={scrollRef}
        className={cn(
          "flex-1 overflow-y-auto scrollbar-app",
          compact ? "p-3" : "p-4 sm:p-6",
        )}
      >
        {isEmpty ? (
          <EmptyState onSelect={onSuggestion} disabled={isStreaming} compact={compact} />
        ) : (
          <div className={cn("mx-auto max-w-3xl space-y-6", compact && "max-w-none space-y-4")}>
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} initials={initials} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-border bg-card/50 p-3">
        <div
          className={cn(
            "relative flex items-end gap-2 rounded-2xl border bg-background p-2 shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20",
            overLimit ? "border-rose-500" : "border-border",
          )}
        >
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask MediAssist AI anything about your medications…"
            rows={1}
            disabled={isStreaming}
            className="min-h-[44px] flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          {isStreaming ? (
            <Button
              size="icon"
              variant="destructive"
              onClick={onStop}
              className="h-10 w-10 shrink-0 rounded-xl"
              aria-label="Stop generating"
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="icon"
              onClick={onSend}
              disabled={!input.trim() || overLimit}
              className="h-10 w-10 shrink-0 rounded-xl"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span className="hidden sm:inline">
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              Enter
            </kbd>{" "}
            to send ·{" "}
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              Shift+Enter
            </kbd>{" "}
            for newline
          </span>
          <span className={cn(overLimit && "font-medium text-rose-500")}>
            {input.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  onSelect,
  disabled,
  compact = false,
}: {
  onSelect: (prompt: string) => void;
  disabled: boolean;
  compact?: boolean;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="relative mb-5"
      >
        <span
          className={cn(
            "grid place-items-center rounded-3xl gradient-primary text-white shadow-glow",
            compact ? "h-14 w-14" : "h-16 w-16",
          )}
        >
          <Plus className={compact ? "h-7 w-7" : "h-8 w-8"} strokeWidth={2.5} />
        </span>
        <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-white dark:bg-slate-900">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
        </span>
      </motion.div>

      <h2 className={cn("font-bold tracking-tight", compact ? "text-xl" : "text-2xl")}>
        Meet MediAssist AI
      </h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Your intelligent health companion. Ask about medications, schedules,
        missed doses, and general health topics.
      </p>

      <div className={cn("mt-6 grid w-full gap-2.5", compact ? "grid-cols-1" : "max-w-2xl sm:grid-cols-2")}>
        {SUGGESTED_PROMPTS.map((prompt, i) => (
          <motion.button
            key={prompt}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 + i * 0.06 }}
            onClick={() => onSelect(prompt)}
            disabled={disabled}
            className="group flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-medium sm:text-sm">{prompt}</span>
          </motion.button>
        ))}
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <AlertCircle className="h-3.5 w-3.5" />
        Educational information only — not a substitute for professional medical advice.
      </p>
    </div>
  );
}

function MessageBubble({
  message,
  initials,
}: {
  message: ChatMessage;
  initials: string;
}) {
  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn("flex gap-3", isUser && "flex-row-reverse")}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-sm gradient-primary">
        {isUser ? (
          <span className="text-xs font-bold">{initials}</span>
        ) : (
          <Sparkles className="h-5 w-5" />
        )}
      </span>

      <div className={cn("flex max-w-[85%] flex-col gap-1.5", isUser && "items-end")}>
        <div
          className={cn(
            "group relative rounded-2xl px-4 py-3 text-sm",
            isUser
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : message.error
                ? "rounded-tl-sm border border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300"
                : "rounded-tl-sm border border-border bg-card",
          )}
        >
          {isAssistant && message.streaming && !message.content ? (
            <TypingIndicator />
          ) : isAssistant ? (
            <MarkdownRenderer content={message.content} />
          ) : (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          )}

          {isAssistant && !message.streaming && message.content && !message.error && (
            <button
              onClick={handleCopy}
              className="absolute -bottom-3 right-2 flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground opacity-0 shadow-sm transition-all hover:text-foreground group-hover:opacity-100"
              aria-label="Copy response"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-1" aria-label="Assistant is typing">
      <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60" />
      <span className="ml-1 text-xs text-muted-foreground">MediAssist AI is thinking…</span>
    </div>
  );
}
