"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import type { Message, RoutingInfo } from "../../lib/types";
import {
  BotIcon, UserIcon, CopyIcon, CheckIcon, RefreshIcon,
  ChevronDownIcon, ChevronRightIcon, RouteIcon, ZapIcon,
  CpuIcon, DollarIcon, AlertIcon,
} from "../ui/icons";

// ─── Routing Details Panel ─────────────────────────────────────────────────────

function RoutingBadge({ routing }: { routing: RoutingInfo }) {
  const [open, setOpen] = useState(false);

  const categoryColors: Record<string, string> = {
    coding: "text-blue-400 bg-blue-400/10",
    math: "text-orange-400 bg-orange-400/10",
    creative: "text-purple-400 bg-purple-400/10",
    analysis: "text-cyan-400 bg-cyan-400/10",
    summarization: "text-green-400 bg-green-400/10",
    translation: "text-yellow-400 bg-yellow-400/10",
    conversation: "text-pink-400 bg-pink-400/10",
    general: "text-[var(--foreground-muted)] bg-white/5",
  };

  const catColor = categoryColors[routing.task_category] ?? categoryColors.general;

  return (
    <div className="mt-2.5">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-xs text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors group"
        aria-expanded={open}
      >
        <RouteIcon size={12} className="text-[var(--accent)] shrink-0" />
        <span className="font-medium">{routing.selected_model_display_name}</span>
        <span className="text-[var(--foreground-dim)]">·</span>
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${catColor}`}>
          {routing.task_category}
        </span>
        {routing.fallback_used && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium text-warning bg-warning/10">
            fallback
          </span>
        )}
        <span className="ml-auto transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "none" }}>
          <ChevronDownIcon size={12} />
        </span>
        <span className="sr-only">{open ? "Hide" : "Show"} routing details</span>
      </button>

      {open && (
        <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-2.5 animate-slide-up">
          <p className="text-[var(--foreground)] leading-relaxed">{routing.routing_reason}</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 pt-1 border-t border-[var(--border)]">
            <Stat icon={<CpuIcon />} label="Provider" value={routing.provider} />
            <Stat icon={<RouteIcon />} label="Candidates" value={String(routing.candidate_count)} />
            {routing.routing_overhead_ms != null && (
              <Stat icon={<ZapIcon />} label="Routing" value={`${routing.routing_overhead_ms.toFixed(0)} ms`} />
            )}
            {routing.estimated_cost != null && (
              <Stat icon={<DollarIcon />} label="Est. cost" value={`$${routing.estimated_cost.toFixed(5)}`} />
            )}
            <Stat icon={<CpuIcon />} label="Router" value={routing.router_type} />
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[var(--foreground-muted)]">
      <span className="text-[var(--foreground-dim)] shrink-0">{icon}</span>
      <span>{label}:</span>
      <span className="text-[var(--foreground)] font-medium truncate">{value}</span>
    </div>
  );
}

// ─── Message Bubble ────────────────────────────────────────────────────────────

interface ChatMessageProps {
  message: Message;
  onRetry?: () => void;
}

export function ChatMessage({ message, onRetry }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [message.content]);

  // Format timestamp
  const time = message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div
      className={`flex gap-3 px-4 py-3 group animate-slide-up ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
      role="article"
      aria-label={`${isUser ? "You" : "Assistant"} at ${time}`}
    >
      {/* Avatar */}
      <div
        className={`shrink-0 mt-0.5 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser
            ? "bg-[var(--accent)] text-white"
            : "bg-[var(--surface)] border border-[var(--border)] text-[var(--accent)]"
        }`}
        aria-hidden
      >
        {isUser ? <UserIcon size={16} /> : <BotIcon size={16} />}
      </div>

      {/* Content */}
      <div className={`flex flex-col gap-1 max-w-[82%] min-w-0 ${isUser ? "items-end" : "items-start"}`}>
        <div className="flex items-center gap-2 text-[11px] text-[var(--foreground-dim)]">
          <span className="font-medium">{isUser ? "You" : "Assistant"}</span>
          <span>{time}</span>
          {message.latency_ms && !isUser && (
            <span className="text-[var(--foreground-dim)]">{message.latency_ms.toFixed(0)} ms</span>
          )}
        </div>

        {/* Error state */}
        {message.error ? (
          <div className="rounded-lg border border-[var(--error)]/30 bg-[var(--error)]/8 p-3 text-sm text-[var(--error)] flex gap-2 items-start">
            <AlertIcon size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-medium mb-1">Error</p>
              <p className="text-[var(--error)]/80 text-xs">{message.error}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="mt-2 flex items-center gap-1 text-xs text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
                >
                  <RefreshIcon size={12} />
                  Retry
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Message text */}
            <div
              className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                isUser
                  ? "bg-[var(--accent)] text-white rounded-tr-sm"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] rounded-tl-sm"
              } ${message.isStreaming ? "streaming-cursor" : ""}`}
            >
              <MessageContent content={message.content} isUser={isUser} />

              {/* Streaming indicator dots */}
              {message.isStreaming && message.content === "" && (
                <ThinkingDots />
              )}
            </div>

            {/* Assistant actions + routing */}
            {!isUser && !message.isStreaming && message.content && (
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-all"
                  aria-label="Copy message"
                >
                  {copied ? <CheckIcon size={13} className="text-success" /> : <CopyIcon size={13} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                {onRetry && (
                  <button
                    onClick={onRetry}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-all"
                    aria-label="Regenerate response"
                  >
                    <RefreshIcon size={13} />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>
            )}

            {/* Routing details */}
            {!isUser && message.routing && !message.isStreaming && (
              <RoutingBadge routing={message.routing} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Message Content ───────────────────────────────────────────────────────────

function MessageContent({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) return <p className="whitespace-pre-wrap break-words">{content}</p>;

  // Simple markdown-like rendering for assistant messages
  const parts = content.split(/(```[\s\S]*?```|`[^`]+`|\*\*[^*]+\*\*)/g);

  return (
    <div className="prose-sm break-words">
      {parts.map((part, i) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const lines = part.slice(3, -3).split("\n");
          const lang = lines[0].trim();
          const code = lines.slice(1).join("\n");
          return (
            <CodeBlock key={i} language={lang} code={code} />
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={i}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        // Render plain paragraphs
        return <span key={i} className="whitespace-pre-wrap">{part}</span>;
      })}
    </div>
  );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="relative my-2 rounded-lg overflow-hidden border border-[var(--border)]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--background)] border-b border-[var(--border)]">
        <span className="text-[10px] font-mono text-[var(--foreground-dim)] uppercase tracking-wider">
          {language || "code"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
        >
          {copied ? <CheckIcon size={11} className="text-success" /> : <CopyIcon size={11} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="!m-0 !border-0 !rounded-none overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex gap-1 items-center h-4" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-current opacity-40"
          style={{ animation: `pulse-soft 1.4s ease-in-out ${i * 0.2}s infinite` }}
        />
      ))}
    </span>
  );
}

// ─── Message List ──────────────────────────────────────────────────────────────

interface MessageListProps {
  messages: Message[];
  onRetry?: (messageId: string) => void;
}

export function MessageList({ messages, onRetry }: MessageListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-6 px-4 text-center overflow-y-auto">
        <div className="w-16 h-16 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center">
          <BotIcon size={32} className="text-[var(--accent)]" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-[var(--foreground)] mb-2">
            Adaptive LLM Router
          </h2>
          <p className="text-[var(--foreground-muted)] text-sm max-w-sm leading-relaxed">
            Your prompt is automatically routed to the best model based on task type, quality, cost, and latency.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
          {[
            "Explain binary search with examples",
            "Write a haiku about machine learning",
            "Summarize the key ideas in this paragraph",
            "Debug this Python code snippet",
          ].map((prompt) => (
            <SuggestionChip key={prompt} text={prompt} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      className="flex flex-col py-2 overflow-y-auto flex-1 min-h-0"
      role="log"
      aria-live="polite"
      aria-label="Conversation"
    >
      {messages.map((msg) => (
        <ChatMessage
          key={msg.id}
          message={msg}
          onRetry={onRetry && msg.role === "assistant" ? () => onRetry(msg.id) : undefined}
        />
      ))}
    </div>
  );
}

function SuggestionChip({ text }: { text: string }) {
  return (
    <button className="text-left px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-hover)] text-xs text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-all leading-relaxed">
      {text}
    </button>
  );
}
