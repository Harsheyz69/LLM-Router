"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import type {
  Conversation,
  Message,
  ChatPreferences,
  ChatResponse,
} from "../../lib/types";
import { sendChat, streamChat, checkHealth, ApiError, type StreamEvent } from "../../lib/api";
import { Sidebar, TopBar } from "./Sidebar";
import { ChatComposer } from "./ChatComposer";
import { MessageList } from "./ChatMessage";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeId() {
  return crypto.randomUUID();
}

function deriveTitle(firstMessage: string): string {
  const trimmed = firstMessage.trim();
  return trimmed.length > 50 ? trimmed.slice(0, 47) + "…" : trimmed;
}

// ─── Chat Workspace ───────────────────────────────────────────────────────────

export default function ChatWorkspace() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [providerStatus, setProviderStatus] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);

  // Poll health on mount
  useEffect(() => {
    checkHealth()
      .then((r) => setProviderStatus(r.providers))
      .catch(() => {/* silent — backend may not be running */});
  }, []);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  // ── Conversation management ──

  const createConversation = useCallback((): Conversation => {
    const c: Conversation = {
      id: makeId(),
      title: "New conversation",
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setConversations((prev) => [c, ...prev]);
    setActiveId(c.id);
    return c;
  }, []);

  const handleNew = useCallback(() => {
    const c = createConversation();
    setSidebarOpen(false);
    return c;
  }, [createConversation]);

  const handleSelect = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  const handleDelete = useCallback((id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setActiveId((prev) => (prev === id ? null : prev));
  }, []);

  const updateConversation = useCallback(
    (id: string, updater: (c: Conversation) => Conversation) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? updater(c) : c))
      );
    },
    []
  );

  const addMessage = useCallback(
    (convId: string, msg: Message) => {
      updateConversation(convId, (c) => ({
        ...c,
        messages: [...c.messages, msg],
        updatedAt: new Date(),
        title: c.messages.length === 0 ? deriveTitle(msg.content) : c.title,
      }));
    },
    [updateConversation]
  );

  const updateLastAssistant = useCallback(
    (convId: string, updater: (m: Message) => Message) => {
      updateConversation(convId, (c) => {
        const msgs = [...c.messages];
        for (let i = msgs.length - 1; i >= 0; i--) {
          if (msgs[i].role === "assistant") {
            msgs[i] = updater(msgs[i]);
            break;
          }
        }
        return { ...c, messages: msgs, updatedAt: new Date() };
      });
    },
    [updateConversation]
  );

  // ── Send ──

  const handleSend = useCallback(
    async (userMessage: string, preferences: ChatPreferences) => {
      if (isGenerating) return;

      // Ensure there's an active conversation
      let convId = activeId;
      if (!convId) {
        const c = createConversation();
        convId = c.id;
      }

      // Optimistically add user message
      const userMsg: Message = {
        id: makeId(),
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      };
      addMessage(convId, userMsg);

      // Add a placeholder assistant message
      const assistantMsgId = makeId();
      const assistantPlaceholder: Message = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        isStreaming: true,
        timestamp: new Date(),
      };
      addMessage(convId, assistantPlaceholder);
      setIsGenerating(true);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        if (preferences.local_only || true) {
          // Try streaming first
          await runStreaming(convId, userMessage, preferences, ctrl.signal);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // user stopped
        // Fallback to non-streaming
        try {
          await runBlocking(convId, userMessage, preferences);
        } catch (err2) {
          const msg =
            err2 instanceof ApiError ? err2.message : "Failed to get a response. Please try again.";
          updateLastAssistant(convId, (m) => ({
            ...m,
            content: "",
            error: msg,
            isStreaming: false,
          }));
        }
      } finally {
        setIsGenerating(false);
        abortRef.current = null;
      }
    },
    [activeId, isGenerating, addMessage, updateLastAssistant, createConversation]
  );

  const runStreaming = async (
    convId: string,
    message: string,
    prefs: ChatPreferences,
    signal: AbortSignal
  ) => {
    let hasContent = false;

    for await (const event of streamChat(message, prefs, convId, signal)) {
      const e = event as StreamEvent;
      if (e.event === "token" && "text" in e.data) {
        hasContent = true;
        const tokenData = e.data as { text: string };
        updateLastAssistant(convId, (m) => ({
          ...m,
          content: m.content + tokenData.text,
          isStreaming: true,
        }));
      } else if (e.event === "routing" && "routing" in e.data) {
        updateLastAssistant(convId, (m) => ({
          ...m,
          routing: (e.data as { routing: Message["routing"] }).routing,
        }));
      } else if (e.event === "done") {
        const doneData = e.data as { latency_ms?: number | null };
        updateLastAssistant(convId, (m) => ({
          ...m,
          isStreaming: false,
          latency_ms: doneData.latency_ms ?? undefined,
        }));
      } else if (e.event === "error" && "message" in e.data) {
        updateLastAssistant(convId, (m) => ({
          ...m,
          content: "",
          error: (e.data as { message: string }).message,
          isStreaming: false,
        }));
      }
    }

    if (!hasContent) throw new Error("Stream produced no content");
  };

  const runBlocking = async (
    convId: string,
    message: string,
    prefs: ChatPreferences
  ) => {
    const resp: ChatResponse = await sendChat(message, prefs, convId);
    updateLastAssistant(convId, (m) => ({
      ...m,
      content: resp.message,
      routing: resp.routing,
      usage: resp.usage,
      latency_ms: resp.latency_ms,
      isStreaming: false,
    }));
  };

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    if (activeId) {
      updateLastAssistant(activeId, (m) => ({
        ...m,
        isStreaming: false,
        content: m.content || "",
      }));
    }
    setIsGenerating(false);
  }, [activeId, updateLastAssistant]);

  const handleRetry = useCallback(
    (messageId: string) => {
      if (!activeId || isGenerating) return;
      const conv = conversations.find((c) => c.id === activeId);
      if (!conv) return;

      // Find the user message before this assistant message
      const idx = conv.messages.findIndex((m) => m.id === messageId);
      if (idx <= 0) return;
      const prevUser = conv.messages[idx - 1];
      if (prevUser.role !== "user") return;

      // Remove the failed assistant message, then re-send
      updateConversation(activeId, (c) => ({
        ...c,
        messages: c.messages.slice(0, idx),
      }));

      handleSend(prevUser.content, {
        priority: "balanced",
        local_only: false,
        max_cost_per_request: null,
      });
    },
    [activeId, conversations, handleSend, isGenerating, updateConversation]
  );

  const title = activeConversation?.title ?? "Adaptive LLM Router";

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--background)]">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onNew={handleNew}
        onDelete={handleDelete}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
        <TopBar
          title={title}
          onMenuToggle={() => setSidebarOpen((v) => !v)}
          onNew={handleNew}
          providerStatus={providerStatus}
        />

        <main className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden max-w-3xl mx-auto w-full">
            <MessageList
              messages={activeConversation?.messages ?? []}
              onRetry={handleRetry}
            />
            <ChatComposer
              onSend={handleSend}
              onStop={handleStop}
              isGenerating={isGenerating}
              disabled={false}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
