"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import type { ChatPreferences, RoutingPriority } from "../../lib/types";
import {
  SendIcon, StopIcon, ChevronDownIcon, ZapIcon, DollarIcon, CpuIcon,
} from "../ui/icons";

// ─── Priority Selector ─────────────────────────────────────────────────────────

const PRIORITIES: { value: RoutingPriority; label: string; desc: string; icon: React.ReactNode }[] = [
  { value: "quality", label: "Quality", desc: "Best answer, higher cost", icon: <CpuIcon size={13} /> },
  { value: "balanced", label: "Balanced", desc: "Quality + cost tradeoff", icon: <ZapIcon size={13} /> },
  { value: "speed", label: "Speed", desc: "Fast response, lighter model", icon: <ZapIcon size={13} /> },
  { value: "cost", label: "Cost", desc: "Cheapest compatible model", icon: <DollarIcon size={13} /> },
];

function PriorityPill({
  preferences,
  onChange,
}: {
  preferences: ChatPreferences;
  onChange: (p: Partial<ChatPreferences>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const current = PRIORITIES.find((p) => p.value === preferences.priority) ?? PRIORITIES[1];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground-muted)] border border-[var(--border)] hover:border-[var(--border-hover)] hover:text-[var(--foreground)] bg-[var(--surface)] transition-all"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-[var(--accent)]">{current.icon}</span>
        <span>{current.label}</span>
        <ChevronDownIcon size={11} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className="absolute bottom-full mb-2 left-0 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl shadow-black/40 p-1 z-50 animate-slide-up"
          role="listbox"
          aria-label="Routing priority"
        >
          {PRIORITIES.map((p) => (
            <button
              key={p.value}
              role="option"
              aria-selected={p.value === preferences.priority}
              onClick={() => { onChange({ priority: p.value }); setOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-xs transition-colors ${
                p.value === preferences.priority
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "text-[var(--foreground-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              }`}
            >
              <span className={p.value === preferences.priority ? "text-[var(--accent)]" : "text-[var(--foreground-dim)]"}>
                {p.icon}
              </span>
              <div>
                <div className="font-medium">{p.label}</div>
                <div className="text-[10px] opacity-70 mt-0.5">{p.desc}</div>
              </div>
            </button>
          ))}

          {/* Local-only toggle */}
          <div className="border-t border-[var(--border)] mt-1 pt-1 px-3 py-2 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--foreground-muted)]">Local models only</div>
              <div className="text-[10px] text-[var(--foreground-dim)]">Excludes cloud APIs</div>
            </div>
            <Toggle
              checked={preferences.local_only}
              onChange={(v) => onChange({ local_only: v })}
              label="Local only"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-8 h-4 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
        checked ? "bg-[var(--accent)]" : "bg-[var(--border)]"
      }`}
    >
      <span
        className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

// ─── Main Composer ─────────────────────────────────────────────────────────────

interface ChatComposerProps {
  onSend: (message: string, preferences: ChatPreferences) => void;
  onStop?: () => void;
  isGenerating: boolean;
  disabled?: boolean;
}

const DEFAULT_PREFERENCES: ChatPreferences = {
  priority: "balanced",
  local_only: false,
  max_cost_per_request: null,
};

export function ChatComposer({ onSend, onStop, isGenerating, disabled }: ChatComposerProps) {
  const [message, setMessage] = useState("");
  const [preferences, setPreferences] = useState<ChatPreferences>(DEFAULT_PREFERENCES);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [message]);

  const handleSend = useCallback(() => {
    const trimmed = message.trim();
    if (!trimmed || isGenerating) return;
    onSend(trimmed, preferences);
    setMessage("");
    textareaRef.current?.focus();
  }, [message, isGenerating, preferences, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const updatePreferences = useCallback((p: Partial<ChatPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...p }));
  }, []);

  const canSend = message.trim().length > 0 && !isGenerating && !disabled;

  return (
    <div className="border-t border-[var(--border)] bg-[var(--background)]/80 backdrop-blur-sm px-4 py-3">
      <div className="max-w-3xl mx-auto">
        <div
          className={`relative rounded-2xl border transition-all duration-200 bg-[var(--surface)] ${
            message.length > 0
              ? "border-[var(--accent)]/40 shadow-lg shadow-[var(--accent)]/5"
              : "border-[var(--border)] hover:border-[var(--border-hover)]"
          }`}
        >
          {/* Text area */}
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything — the router will pick the best model…"
            disabled={disabled}
            rows={1}
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-12 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-dim)] focus:outline-none disabled:opacity-50"
            aria-label="Message input"
            aria-multiline="true"
            style={{ minHeight: "52px" }}
          />

          {/* Toolbar row */}
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-3 py-2.5">
            <PriorityPill preferences={preferences} onChange={updatePreferences} />

            <div className="flex items-center gap-2">
              {/* Character count hint */}
              {message.length > 2000 && (
                <span className={`text-[10px] font-mono ${message.length > 30000 ? "text-[var(--error)]" : "text-[var(--foreground-dim)]"}`}>
                  {message.length.toLocaleString()}
                </span>
              )}

              {/* Send / Stop */}
              {isGenerating ? (
                <button
                  onClick={onStop}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--error)]/15 text-[var(--error)] hover:bg-[var(--error)]/25 border border-[var(--error)]/30 transition-all"
                  aria-label="Stop generating"
                >
                  <StopIcon size={12} />
                  Stop
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!canSend}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    canSend
                      ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shadow-md shadow-[var(--accent)]/30"
                      : "bg-[var(--surface-hover)] text-[var(--foreground-dim)] cursor-not-allowed"
                  }`}
                  aria-label="Send message"
                >
                  <SendIcon size={13} />
                  Send
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer hint */}
        <p className="text-center text-[10px] text-[var(--foreground-dim)] mt-2">
          Press <kbd className="px-1 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] font-mono">Enter</kbd> to send,{" "}
          <kbd className="px-1 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] font-mono">Shift+Enter</kbd> for new line
        </p>
      </div>
    </div>
  );
}
