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
      const storedState = loadStoredState(window.localStorage);
      if (storedState.conversations.length === 0) {
        const stateWithFirstConversation = addNewConversation(storedState);
        setState(stateWithFirstConversation);
        persist(stateWithFirstConversation, setStorageWarning);
      } else {
        setState(storedState);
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

  const updateStoredState = useCallback((updater: (state: StoredState) => StoredState) => {
    setState((current) => {
      const next = updater(current);
      if (next === current) return current;
      persist(next, setStorageWarning);
      return next;
    });
  }, []);

  const onNew = () => updateStoredState((current) => addNewConversation(current));
  const onSelect = (id: string) =>
    updateStoredState((current) => ({ ...current, activeConversationId: id }));
  const onDelete = (id: string) =>
    updateStoredState((current) => {
      const conversations = current.conversations.filter(
        (conversation) => conversation.id !== id,
      );
      if (conversations.length === 0) {
        return addNewConversation({ ...current, conversations });
      }
      const nextActiveConversationId =
        current.activeConversationId === id
          ? [...conversations].sort(
              (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
            )[0].id
          : current.activeConversationId;
      return { ...current, conversations, activeConversationId: nextActiveConversationId };
    });

  const activeConversationId = activeConversation?.id ?? null;

  const onMessagesChange = useCallback(
    (messages: UIMessage[]) => {
      if (!activeConversationId) return;
      updateStoredState((current) => {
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
    [activeConversationId, updateStoredState],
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

function addNewConversation(state: StoredState): StoredState {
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
  const firstUserMessage = messages.find((message) => message.role === "user");
  const firstUserText = firstUserMessage?.parts
    .find((part) => part.type === "text")
    ?.text.trim();
  return firstUserText ? firstUserText.slice(0, 40) : fallback;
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
