import { describe, expect, it } from "vitest";
import { rankProducts, tokenMatchCount } from "@/lib/ranking";
import type { Product } from "@/lib/types";

const base = (product: Partial<Product> & Pick<Product, "id" | "title" | "price">): Product => ({
  description: "",
  rating: 4,
  category: "beauty",
  thumbnail: "",
  availabilityStatus: "In Stock",
  ...product,
});

describe("ranking", () => {
  it("counts title token matches double", () => {
    const product = base({
      id: 1,
      title: "Red Lipstick",
      description: "A red cosmetic",
      price: 10,
      tags: ["lipstick"],
    });
    expect(tokenMatchCount(product, "red lipstick")).toBe(6);
  });

  it("sorts price ascending with stock and rating tie-breaks", () => {
    const ranked = rankProducts(
      [
        base({ id: 1, title: "A", price: 10, rating: 3 }),
        base({ id: 2, title: "B", price: 5, rating: 4 }),
        base({ id: 3, title: "C", price: 1, availabilityStatus: "Out of Stock" }),
        base({ id: 4, title: "D", price: 5, rating: 5 }),
      ],
      "price_asc",
    );
    expect(ranked.map((product) => product.id)).toEqual([4, 2, 1, 3]);
  });

  it("sorts rating descending then price ascending", () => {
    const ranked = rankProducts(
      [
        base({ id: 1, title: "A", price: 20, rating: 4.9 }),
        base({ id: 2, title: "B", price: 10, rating: 4.9 }),
        base({ id: 3, title: "C", price: 1, rating: 4.1 }),
      ],
      "rating_desc",
    );
    expect(ranked.map((product) => product.id)).toEqual([2, 1, 3]);
  });
});
