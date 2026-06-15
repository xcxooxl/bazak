"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { UIMessage } from "ai";
import { loadStoredState, saveStoredState } from "@/lib/storage";
import type { StoredConversation, StoredState } from "@/lib/types";
import { ChatView } from "./ChatView";
import { Sidebar } from "./Sidebar";
import { StorageWarning } from "./StorageWarning";

export function ChatApp() {
  const [state, setState] = useState<StoredState>(() => initialState());
  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loaded = loadStoredState(window.localStorage);
      if (loaded.conversations.length === 0) {
        const seeded = withConversation(loaded);
        setState(seeded);
        persist(seeded, setStorageWarning);
      } else {
        setState(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeConversation = useMemo(
    () =>
      state.conversations.find(
        (conversation) => conversation.id === state.activeConversationId,
      ) ?? state.conversations[0],
    [state],
  );

  const updateState = useCallback((updater: (state: StoredState) => StoredState) => {
    setState((current) => {
      const next = updater(current);
      if (next === current) return current;
      persist(next, setStorageWarning);
      return next;
    });
  }, []);

  const onNew = () => updateState((current) => withConversation(current));
  const onSelect = (id: string) =>
    updateState((current) => ({ ...current, activeConversationId: id }));
  const onDelete = (id: string) =>
    updateState((current) => {
      const conversations = current.conversations.filter(
        (conversation) => conversation.id !== id,
      );
      if (conversations.length === 0) {
        return withConversation({ ...current, conversations });
      }
      const activeConversationId =
        current.activeConversationId === id
          ? [...conversations].sort(
              (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
            )[0].id
          : current.activeConversationId;
      return { ...current, conversations, activeConversationId };
    });

  const activeConversationId = activeConversation?.id ?? null;

  const onMessagesChange = useCallback(
    (messages: UIMessage[]) => {
      if (!activeConversationId) return;
      updateState((current) => {
        let changed = false;
        const conversations = current.conversations.map((conversation) => {
          if (conversation.id !== activeConversationId) return conversation;
          if (messagesEqual(conversation.messages, messages)) return conversation;
          changed = true;
          return {
            ...conversation,
            title: titleForMessages(messages, conversation.title),
            messages,
            updatedAt: new Date().toISOString(),
          };
        });
        return changed ? { ...current, conversations } : current;
      });
    },
    [activeConversationId, updateState],
  );

  if (!activeConversation) return null;

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <StorageWarning
        visible={storageWarning}
        onDismiss={() => setStorageWarning(false)}
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          conversations={state.conversations}
          onNew={onNew}
          onSelect={onSelect}
          onDelete={onDelete}
          activeId={state.activeConversationId}
        />
        <ChatView
          key={activeConversation.id}
          conversationId={activeConversation.id}
          initialMessages={activeConversation.messages}
          onMessagesChange={onMessagesChange}
        />
      </div>
    </div>
  );
}

function initialState(): StoredState {
  return {
    version: 1,
    activeConversationId: null,
    conversations: [],
  };
}

function withConversation(state: StoredState): StoredState {
  const now = new Date().toISOString();
  const conversation: StoredConversation = {
    id: crypto.randomUUID(),
    title: "New conversation",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  return {
    ...state,
    activeConversationId: conversation.id,
    conversations: [conversation, ...state.conversations],
  };
}

function titleForMessages(messages: UIMessage[], fallback: string) {
  if (fallback !== "New conversation") return fallback;
  const firstUser = messages.find((message) => message.role === "user");
  const text = firstUser?.parts.find((part) => part.type === "text")?.text.trim();
  return text ? text.slice(0, 40) : fallback;
}

function persist(
  state: StoredState,
  setStorageWarning: (visible: boolean) => void,
) {
  if (typeof window === "undefined") return;
  const result = saveStoredState(window.localStorage, state);
  if (!result.ok) setStorageWarning(true);
}

function messagesEqual(a: UIMessage[], b: UIMessage[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}
