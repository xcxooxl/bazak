"use client";

import type { StoredConversation } from "@/lib/types";

export function Sidebar({
  conversations,
  onNew,
  onSelect,
  onDelete,
  activeId,
}: {
  conversations: StoredConversation[];
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  activeId: string | null;
}) {
  const conversationsByRecentActivity = [...conversations].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-line bg-surface-muted md:w-72">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-[13px] font-semibold text-white shadow-sm">
          B
        </span>
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-semibold text-foreground">
            Bazak Copilot
          </span>
          <span className="truncate text-[11px] text-muted">Shopping assistant</span>
        </div>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          data-testid="new-conversation-button"
          onClick={onNew}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M10 5v10M5 10h10" />
          </svg>
          New conversation
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {conversationsByRecentActivity.map((conversation) => {
          const isActive = activeId === conversation.id;
          return (
            <div
              key={conversation.id}
              data-testid="sidebar-conversation"
              className={`group relative rounded-lg transition ${
                isActive
                  ? "bg-surface shadow-sm ring-1 ring-line-strong"
                  : "hover:bg-surface/70"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(conversation.id)}
                className="block w-full rounded-lg px-3 py-2 pr-9 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <span
                  className={`block truncate text-sm font-medium ${
                    isActive ? "text-foreground" : "text-foreground/80"
                  }`}
                >
                  {conversation.title}
                </span>
                <span className="mt-0.5 block text-[11px] text-muted">
                  {relativeTime(conversation.updatedAt)}
                </span>
              </button>
              <button
                type="button"
                data-testid="delete-conversation-button"
                onClick={() => onDelete(conversation.id)}
                aria-label="Delete conversation"
                title="Delete conversation"
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md text-subtle opacity-0 transition hover:bg-surface-muted hover:text-red-600 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent group-hover:opacity-100"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 6h12M8 6V4.5A1.5 1.5 0 0 1 9.5 3h1A1.5 1.5 0 0 1 12 4.5V6m2 0v9a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 6 15V6M8.5 9v5M11.5 9v5" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function relativeTime(value: string) {
  const deltaMs = Date.now() - Date.parse(value);
  const minutes = Math.max(0, Math.round(deltaMs / 60000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
