import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import {
  loadStoredState,
  saveStoredState,
  STORAGE_KEY,
  trimForPersistence,
} from "@/lib/storage";
import type { StoredState } from "@/lib/types";

class MemoryStorage {
  private values = new Map<string, string>();
  shouldThrow = false;

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    if (this.shouldThrow) {
      throw new DOMException("full", "QuotaExceededError");
    }
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("storage", () => {
  it("falls back to empty state on corrupt JSON and wrong version", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, "{nope");
    expect(loadStoredState(storage)).toEqual({
      version: 1,
      activeConversationId: null,
      conversations: [],
    });

    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, conversations: [] }));
    expect(loadStoredState(storage).conversations).toEqual([]);
  });

  it("reports quota failure without throwing", () => {
    const storage = new MemoryStorage();
    storage.shouldThrow = true;
    expect(
      saveStoredState(storage, {
        version: 1,
        activeConversationId: null,
        conversations: [],
      }),
    ).toEqual({ ok: false, error: "quota" });
  });

  it("trims persisted tool snapshots", () => {
    const message: UIMessage = {
      id: "a",
      role: "assistant",
      parts: [
        {
          type: "tool-searchCatalog",
          toolCallId: "call",
          state: "output-available",
          input: { searches: [{ userNeed: "x" }] },
          output: {
            groups: [
              {
                id: "g",
                label: "x",
                products: [
                  {
                    id: 1,
                    title: "A",
                    description: "x".repeat(300),
                    price: 1,
                    rating: 5,
                    category: "beauty",
                    images: ["drop"],
                  },
                ],
                nearMisses: [],
                retrievalMeta: {
                  mode: "search",
                  endpoints: [],
                  totalCandidates: 1,
                  totalAfterFilters: 1,
                  renderedCount: 1,
                  sort: "relevance",
                  corrections: [],
                },
              },
            ],
          },
        },
      ],
    };
    const state: StoredState = {
      version: 1,
      activeConversationId: "c",
      conversations: [
        {
          id: "c",
          title: "t",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          messages: [message],
        },
      ],
    };

    const trimmed = trimForPersistence(state);
    const part = trimmed.conversations[0].messages[0].parts[0];
    expect(part.type).toBe("tool-searchCatalog");
    if (part.type === "tool-searchCatalog" && part.state === "output-available") {
      const output = part.output as {
        groups: Array<{ products: Array<Record<string, unknown>> }>;
      };
      const product = output.groups[0].products[0];
      expect((product.description as string).length).toBe(200);
      expect(product.images).toBeUndefined();
    }
  });
});
