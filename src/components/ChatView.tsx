"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type ChatStatus, type UIMessage } from "ai";
import {
  SEARCH_CATALOG_PART_TYPE,
  TOOL_STATE_OUTPUT_AVAILABLE,
} from "@/lib/constants";
import { deriveShoppingContext } from "@/lib/shopping-context";
import {
  CATALOG_UNAVAILABLE,
  type ProductCardViewModel,
  type SearchCatalogOutput,
} from "@/lib/types";
import { ProductResults } from "./ProductResults";

export function ChatView({
  conversationId,
  initialMessages,
  onMessagesChange,
}: {
  conversationId: string;
  initialMessages: UIMessage[];
  onMessagesChange: (messages: UIMessage[]) => void;
}) {
  const [input, setInput] = useState("");
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            messages: messages.slice(-12),
            shoppingContext: deriveShoppingContext(messages),
          },
        }),
      }),
    [],
  );

  const chat = useChat({
    id: conversationId,
    messages: initialMessages,
    transport,
    onFinish: ({ messages }) => onMessagesChange(messages),
  });

  useEffect(() => {
    onMessagesChange(durableMessages(chat.messages, chat.status));
  }, [chat.messages, chat.status, onMessagesChange]);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chat.messages, chat.status]);

  const isChatBusy = chat.status === "submitted" || chat.status === "streaming";

  const submitMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || isChatBusy) return;
    setInput("");
    await chat.sendMessage({ text });
  };

  const sendExamplePrompt = async (text: string) => {
    if (isChatBusy) return;
    setInput("");
    await chat.sendMessage({ text });
  };

  const selectProductForFollowUp = async (product: ProductCardViewModel) => {
    if (isChatBusy) return;
    await chat.sendMessage({ text: `I like ${product.title}` });
  };

  const retryLastMessage = async () => {
    chat.clearError();
    await chat.regenerate();
  };

  const hasNoMessages = chat.messages.length === 0;
  const shouldShowAssistantLoadingIndicator =
    isChatBusy && !lastMessageHasSearchCatalogPart(chat.messages);

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="flex items-center gap-2 border-b border-line bg-surface/80 px-5 py-3 backdrop-blur-sm">
        <h1 className="text-sm font-semibold text-foreground">Chat</h1>
        <span className="text-xs text-muted">
          Grounded in the live product catalog
        </span>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6">
          {hasNoMessages ? (
            <WelcomeState onPick={sendExamplePrompt} isChatBusy={isChatBusy} />
          ) : (
            <div className="space-y-5">
              {chat.messages.map((message) => (
                <MessageView
                  key={message.id}
                  message={message}
                  onSelectProduct={selectProductForFollowUp}
                />
              ))}
              {shouldShowAssistantLoadingIndicator ? (
                <AssistantLoadingIndicator />
              ) : null}
            </div>
          )}

          {chat.error ? (
            <div
              role="alert"
              className="mt-5 animate-fade-rise rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              <p className="font-medium">Something went wrong</p>
              <p className="mt-1 text-red-800/90">{chat.error.message}</p>
              <button
                type="button"
                onClick={retryLastMessage}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 transition hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15.5 9a5.5 5.5 0 1 0-1.3 3.6M15.5 5v4h-4" />
                </svg>
                Retry
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="border-t border-line bg-surface/80 px-4 py-3 backdrop-blur-sm">
        <form
          onSubmit={submitMessage}
          className="mx-auto flex w-full max-w-3xl items-end gap-2"
        >
          <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line-strong bg-surface px-3 py-1 shadow-sm transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent-ring">
            <input
              data-testid="chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask for cheap perfume, laptops, skin care under $30..."
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-foreground placeholder:text-subtle focus:outline-none"
            />
          </div>
          <button
            data-testid="send-button"
            type="submit"
            disabled={!input.trim() || isChatBusy}
            aria-label="Send message"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm transition hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-subtle disabled:shadow-none"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3.5 10h11M10 5.5 14.5 10 10 14.5" />
            </svg>
          </button>
        </form>
      </div>
    </main>
  );
}

const EXAMPLE_PROMPTS = [
  "Cheap perfume under $50",
  "Best-rated laptops",
  "Skin care under $30",
  "A laptop and headphones",
];

function WelcomeState({
  onPick,
  isChatBusy,
}: {
  onPick: (text: string) => void;
  isChatBusy: boolean;
}) {
  return (
    <div className="flex flex-col items-center pt-10 text-center sm:pt-16">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-lg font-semibold text-white shadow-sm">
        B
      </span>
      <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
        What are you shopping for?
      </h2>
      <p
        data-testid="clarification-text"
        className="mt-2 max-w-md text-sm text-muted"
      >
        Ask for products, budgets, brands, or comparisons from previous results.
        Every item shown comes straight from the catalog.
      </p>
      <div className="mt-7 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {EXAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isChatBusy}
            onClick={() => onPick(prompt)}
            className="group rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm text-foreground/90 shadow-sm transition hover:border-accent-ring hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
          >
            <span className="flex items-center justify-between gap-2">
              <span>{prompt}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="h-4 w-4 shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-accent"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 10h11M10 5.5 14.5 10 10 14.5" />
              </svg>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function AssistantLoadingIndicator() {
  return <LoadingIndicator label="Thinking..." />;
}

function SearchingIndicator() {
  return <LoadingIndicator label="Searching the catalog..." />;
}

function LoadingIndicator({ label }: { label: string }) {
  return (
    <div className="flex animate-fade-rise items-center gap-2.5 px-1 text-sm text-muted">
      <span className="flex gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent" />
      </span>
      {label}
    </div>
  );
}

function MessageView({
  message,
  onSelectProduct,
}: {
  message: UIMessage;
  onSelectProduct: (product: ProductCardViewModel) => void;
}) {
  const isUser = message.role === "user";

  return (
    <div
      data-testid="chat-message"
      className={`flex animate-fade-rise flex-col gap-3 ${
        isUser ? "items-end" : "items-stretch"
      }`}
    >
      {message.parts.map((part, index) => {
        if (part.type === "text") {
          if (!part.text) return null;
          return (
            <div
              key={index}
              className={
                isUser
                  ? "max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white shadow-sm"
                  : "max-w-[90%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-foreground shadow-sm"
              }
            >
              {part.text}
            </div>
          );
        }
        if (part.type === SEARCH_CATALOG_PART_TYPE) {
          if (part.state === TOOL_STATE_OUTPUT_AVAILABLE) {
            const output = part.output as SearchCatalogOutput;
            if (output.error === CATALOG_UNAVAILABLE) {
              return (
                <div
                  key={index}
                  className="max-w-[90%] rounded-2xl rounded-bl-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  The catalog is unavailable right now. Please retry shortly.
                </div>
              );
            }
            return (
              <ProductResults
                key={index}
                groups={output.groups}
                onSelect={onSelectProduct}
              />
            );
          }
          return <SearchingIndicator key={index} />;
        }
        return null;
      })}
    </div>
  );
}

function lastMessageHasSearchCatalogPart(messages: UIMessage[]) {
  const last = messages.at(-1);
  return last?.parts.some((part) => part.type === SEARCH_CATALOG_PART_TYPE);
}

function durableMessages(messages: UIMessage[], status: ChatStatus) {
  if (status === "ready") return messages;

  const last = messages.at(-1);
  if (last?.role !== "assistant") return messages;
  return messages.slice(0, -1);
}
