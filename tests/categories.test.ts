import { describe, expect, it } from "vitest";
import { repairCategorySlug } from "@/lib/categories";

const valid = ["skin-care", "fragrances", "smartphones", "mobile-accessories"];

describe("category repair", () => {
  it("repairs synonyms to valid runtime slugs", () => {
    expect(repairCategorySlug("skincare", valid)).toEqual({
      category: "skin-care",
      corrections: ['category "skincare" repaired to "skin-care"'],
    });
  });

  it("normalizes slug-like category input", () => {
    expect(repairCategorySlug("Skin Care", valid).category).toBe("skin-care");
  });

  it("drops unknown categories instead of rejecting the tool call", () => {
    expect(repairCategorySlug("mens-bags", valid)).toEqual({
      corrections: ['unknown category "mens-bags" dropped'],
    });
  });
});
