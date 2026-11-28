"use client";

import React, { useState, useCallback, useEffect } from "react";
import type { Conversation } from "../../lib/types";
import {
  PlusIcon, TrashIcon, SearchIcon, BotIcon, MenuIcon, CloseIcon,
} from "../ui/icons";

// ─── Sidebar ───────────────────────────────────────────────────────────────────

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  isOpen,
  onClose,
}: SidebarProps) {
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase())
  );

  // Group conversations by recency — compute timestamp in useEffect to avoid SSR prerender error
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
  }, [conversations]);

  const today = now === null
    ? filtered
    : filtered.filter((c) => now - c.updatedAt.getTime() < 86_400_000);
  const older = now === null
    ? []
    : filtered.filter((c) => now - c.updatedAt.getTime() >= 86_400_000);

  const handleDelete = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      if (deletingId === id) {
        onDelete(id);
        setDeletingId(null);
      } else {
        setDeletingId(id);
        setTimeout(() => setDeletingId(null), 2500);
      }
    },
    [deletingId, onDelete]
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={`fixed lg:relative inset-y-0 left-0 z-40 lg:z-auto flex flex-col w-64 bg-[var(--surface)] border-r border-[var(--border)] transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
        aria-label="Conversation history"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 pt-4 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[var(--accent)] flex items-center justify-center">
              <BotIcon size={15} className="text-white" />
            </div>
            <span className="font-semibold text-sm text-[var(--foreground)]">LLM Router</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onNew}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-all"
              aria-label="New conversation"
            >
              <PlusIcon size={16} />
            </button>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-hover)] transition-all lg:hidden"
              aria-label="Close sidebar"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-2 pt-2 pb-1">
          <label className="relative flex items-center">
            <SearchIcon size={13} className="absolute left-2.5 text-[var(--foreground-dim)] pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg pl-7 pr-3 py-1.5 text-xs text-[var(--foreground)] placeholder:text-[var(--foreground-dim)] focus:outline-none focus:border-[var(--accent)]/50 transition-colors"
            />
          </label>
        </div>

        {/* Conversation list */}
        <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <BotIcon size={24} className="text-[var(--foreground-dim)]" />
              <p className="text-xs text-[var(--foreground-dim)]">No conversations yet</p>
              <button
                onClick={onNew}
                className="text-xs text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
              >
                Start one →
              </button>
            </div>
          ) : (
            <>
              {today.length > 0 && (
                <GroupLabel label="Today" />
              )}
              {today.map((c) => (
                <ConversationItem
                  key={c.id}
                  conversation={c}
                  isActive={c.id === activeId}
                  isDeleting={deletingId === c.id}
                  onSelect={() => { onSelect(c.id); onClose(); }}
                  onDelete={(e) => handleDelete(e, c.id)}
                />
              ))}
              {older.length > 0 && (
                <GroupLabel label="Earlier" />
              )}
              {older.map((c) => (
                <ConversationItem
                  key={c.id}
                  conversation={c}
                  isActive={c.id === activeId}
                  isDeleting={deletingId === c.id}
                  onSelect={() => { onSelect(c.id); onClose(); }}
                  onDelete={(e) => handleDelete(e, c.id)}
                />
              ))}
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-[var(--border)]">
          <div className="flex items-center gap-2 text-[10px] text-[var(--foreground-dim)]">
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-pulse" />
            <span>Backend connected</span>
          </div>
        </div>
      </aside>
    </>
  );
}

function GroupLabel({ label }: { label: string }) {
  return (
    <p className="px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--foreground-dim)]">
      {label}
    </p>
  );
}

function ConversationItem({
  conversation,
  isActive,
  isDeleting,
  onSelect,
  onDelete,
}: {
  conversation: Conversation;
  isActive: boolean;
  isDeleting: boolean;
  onSelect: () => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  const lastMsg = conversation.messages[conversation.messages.length - 1];
  const preview = lastMsg?.content?.slice(0, 60) ?? "No messages yet";

  return (
    <div
      className={`w-full flex items-start gap-2 px-2 py-2 rounded-lg group transition-all ${
        isActive
          ? "bg-[var(--accent)]/12 border border-[var(--accent)]/20"
          : "hover:bg-[var(--surface-hover)] border border-transparent"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 text-left"
        aria-current={isActive ? "page" : undefined}
        aria-label={`Open conversation: ${conversation.title}`}
      >
        <p
          className={`text-xs font-medium truncate leading-5 ${
            isActive ? "text-[var(--foreground)]" : "text-[var(--foreground-muted)]"
          }`}
        >
          {conversation.title}
        </p>
        <p className="text-[10px] text-[var(--foreground-dim)] truncate leading-4 mt-0.5">
          {preview}
        </p>
      </button>

      <button
        type="button"
        onClick={onDelete}
        className={`shrink-0 mt-0.5 w-5 h-5 flex items-center justify-center rounded transition-all ${
          isDeleting
            ? "text-[var(--error)] bg-[var(--error)]/15 opacity-100"
            : "text-[var(--foreground-dim)] opacity-0 group-hover:opacity-100 hover:text-[var(--error)] hover:bg-[var(--error)]/10"
        }`}
        aria-label={isDeleting ? "Confirm delete" : "Delete conversation"}
        title={isDeleting ? "Click again to confirm" : "Delete"}
      >
        <TrashIcon size={11} />
      </button>
    </div>
  );
}

// ─── Top Bar ───────────────────────────────────────────────────────────────────

interface TopBarProps {
  title: string;
  onMenuToggle: () => void;
  onNew: () => void;
  providerStatus?: Record<string, boolean>;
}

export function TopBar({ title, onMenuToggle, onNew, providerStatus }: TopBarProps) {
  const activeProviders = providerStatus
    ? Object.entries(providerStatus).filter(([, v]) => v).map(([k]) => k)
    : [];

  return (
    <header className="flex items-center justify-between px-4 h-12 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur-sm shrink-0 z-10">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuToggle}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface)] transition-all lg:hidden"
          aria-label="Toggle sidebar"
        >
          <MenuIcon size={18} />
        </button>

        <h1 className="text-sm font-semibold text-[var(--foreground)] truncate max-w-[200px] lg:max-w-xs">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {/* Provider status pills */}
        {activeProviders.length > 0 && (
          <div className="hidden sm:flex items-center gap-1">
            {activeProviders.map((provider) => (
              <span
                key={provider}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--success)]/10 text-[var(--success)] border border-[var(--success)]/20"
              >
                {provider}
              </span>
            ))}
          </div>
        )}

        <button
          onClick={onNew}
          className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground-muted)] border border-[var(--border)] hover:border-[var(--border-hover)] hover:text-[var(--foreground)] bg-[var(--surface)] transition-all"
          aria-label="New conversation"
        >
          <PlusIcon size={13} />
          New chat
        </button>
      </div>
    </header>
  );
}
