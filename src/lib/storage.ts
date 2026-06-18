import type { UIMessage } from "ai";
import { z } from "zod";
import {
  SEARCH_CATALOG_PART_TYPE,
  TOOL_STATE_OUTPUT_AVAILABLE,
} from "./constants";
import { emptyStoredState, type StoredState } from "./types";

export const STORAGE_KEY = "bazak-copilot:v1";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type MessagePart = UIMessage["parts"][number];
type SearchCatalogOutputPart = MessagePart & {
  output: {
    groups: Array<Record<string, unknown>>;
  };
};

const storedStateSchema: z.ZodType<StoredState> = z.object({
  version: z.literal(1),
  activeConversationId: z.string().nullable(),
  conversations: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
      messages: z.array(z.custom<UIMessage>(isPersistableMessage)),
    }),
  ),
});

export function loadStoredState(storage: StorageLike): StoredState {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return emptyStoredState();
    return storedStateSchema.parse(JSON.parse(raw));
  } catch {
    return emptyStoredState();
  }
}

export function saveStoredState(
  storage: StorageLike,
  state: StoredState,
): { ok: true } | { ok: false; error: "quota" | "unknown" } {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(trimForPersistence(state)));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: isQuotaExceeded(error) ? "quota" : "unknown",
    };
  }
}

export function trimForPersistence(state: StoredState): StoredState {
  return {
    ...state,
    conversations: state.conversations.map((conversation) => ({
      ...conversation,
      messages: conversation.messages.map(trimMessage),
    })),
  };
}

export function removeStoredState(storage: StorageLike) {
  storage.removeItem(STORAGE_KEY);
}

function trimMessage(message: UIMessage): UIMessage {
  return {
    ...message,
    parts: message.parts.map((part) => {
      if (!isCompletedSearchCatalogOutputPart(part)) return part;

      return {
        ...part,
        output: {
          ...part.output,
          groups: part.output.groups.map((group) => ({
            ...group,
            products: trimProductsForPersistence(group.products),
            nearMisses: trimProductsForPersistence(group.nearMisses),
          })),
        },
      };
    }),
  };
}

function isCompletedSearchCatalogOutputPart(
  part: MessagePart,
): part is SearchCatalogOutputPart {
  return (
    part.type === SEARCH_CATALOG_PART_TYPE &&
    part.state === TOOL_STATE_OUTPUT_AVAILABLE &&
    typeof part.output === "object" &&
    part.output !== null &&
    Array.isArray((part.output as { groups?: unknown }).groups)
  );
}

function trimProductsForPersistence(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((product) => {
    if (typeof product !== "object" || product === null) return product;
    const record = product as Record<string, unknown>;
    return {
      ...record,
      description:
        typeof record.description === "string"
          ? record.description.slice(0, 200)
          : record.description,
      images: undefined,
    };
  });
}

function isPersistableMessage(value: unknown): value is UIMessage {
  if (typeof value !== "object" || value === null) return false;
  const record = value as UIMessage;
  return (
    typeof record.id === "string" &&
    ["system", "user", "assistant"].includes(record.role) &&
    Array.isArray(record.parts)
  );
}

function isQuotaExceeded(error: unknown) {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}
