import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import { deriveShoppingContext } from "@/lib/shopping-context";
import type { SearchCatalogOutput } from "@/lib/types";

const output: SearchCatalogOutput = {
  groups: [
    {
      id: "group-1",
      label: "perfumes",
      products: [
        {
          id: 2,
          title: "Chanel Coco Noir Eau De",
          description: "Elegant fragrance",
          price: 129.99,
          rating: 4.26,
          brand: "Chanel",
          category: "fragrances",
          thumbnail: "x",
        },
      ],
      nearMisses: [],
      retrievalMeta: {
        mode: "category",
        endpoints: [],
        totalCandidates: 1,
        totalAfterFilters: 1,
        renderedCount: 1,
        sort: "relevance",
        corrections: [],
      },
    },
  ],
};

describe("deriveShoppingContext", () => {
  it("derives shown groups and selected product from persisted messages", () => {
    const messages: UIMessage[] = [
      {
        id: "a",
        role: "assistant",
        parts: [
          {
            type: "tool-searchCatalog",
            toolCallId: "call",
            state: "output-available",
            input: { searches: [{ userNeed: "perfumes" }] },
            output,
          },
        ],
      },
      {
        id: "u",
        role: "user",
        parts: [{ type: "text", text: "I like Chanel Coco Noir Eau De" }],
      },
    ];

    const context = deriveShoppingContext(messages);
    expect(context.shownGroups).toHaveLength(1);
    expect(context.latestGroup?.products[0].id).toBe(2);
    expect(context.selectedProduct?.id).toBe(2);
  });
});
