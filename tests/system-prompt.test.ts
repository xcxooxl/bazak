import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/system-prompt";
import type { ShoppingContext } from "@/lib/types";

const emptyShoppingContext: ShoppingContext = {
  shownGroups: [],
  latestGroup: null,
  selectedProduct: null,
};

describe("system prompt", () => {
  it("separates small talk from off-catalog task requests", () => {
    const prompt = buildSystemPrompt(emptyShoppingContext);

    expect(prompt).toContain(
      "For small talk, greetings, or thanks, reply briefly and do not call a tool.",
    );
    expect(prompt).toContain(
      "For off-catalog task requests such as coding, travel booking, homework, medical/legal advice, or general assistant work",
    );
    expect(prompt).toContain(
      "briefly say you can only help with products in the catalog",
    );
    expect(prompt).toContain("do not call a tool or perform the task");
  });
});
