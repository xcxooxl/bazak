import { describe, expect, it, vi } from "vitest";
import { CatalogClient } from "@/lib/catalog-client";
import { RetrievalExecutor } from "@/lib/retrieval";
import { products } from "./fixtures/products";

const categories = [
  "beauty",
  "fragrances",
  "skin-care",
  "laptops",
  "mobile-accessories",
];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status });
}

function makeFetch() {
  return vi.fn(async (url: string | URL | Request) => {
    const href = url.toString();
    if (href.includes("/category-list")) return json(categories);
    if (href.includes("/category/fragrances")) {
      return json({ products: products.filter((p) => p.category === "fragrances") });
    }
    if (href.includes("/category/laptops")) {
      return json({ products: products.filter((p) => p.category === "laptops") });
    }
    if (href.includes("/category/skin-care")) {
      return json({ products: products.filter((p) => p.category === "skin-care") });
    }
    if (href.includes("/search")) {
      const parsed = new URL(href);
      const query = parsed.searchParams.get("q")?.toLowerCase() ?? "";
      if (query.includes("red lipstick")) return json({ products: [products[4]] });
      if (query.includes("laptop")) return json({ products: [products[6]] });
      return json({
        products: products.filter((p) =>
          `${p.title} ${p.description} ${p.tags?.join(" ")}`.toLowerCase().includes(query),
        ),
      });
    }
    return json({ products });
  });
}

describe("RetrievalExecutor", () => {
  it("uses category-only retrieval without full catalog when enough candidates exist", async () => {
    const fetchImpl = makeFetch();
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl, baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [{ userNeed: "cheap perfume", category: "fragrances" }],
    });

    expect(output.groups[0].retrievalMeta.mode).toBe("category");
    expect(output.groups[0].retrievalMeta.endpoints.map((e) => e.kind)).toEqual([
      "category-list",
      "category",
    ]);
  });

  it("repairs category and swaps nonsense ranges", async () => {
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl: makeFetch(), baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [
        {
          userNeed: "skin care under $30",
          category: "skincare",
          minPrice: 30,
          maxPrice: 10,
          sort: "price_asc",
        },
      ],
    });

    expect(output.groups[0].products.every((product) => product.price <= 30)).toBe(
      true,
    );
    expect(output.groups[0].retrievalMeta.corrections).toContain(
      'category "skincare" repaired to "skin-care"',
    );
    expect(output.groups[0].retrievalMeta.corrections).toContain(
      "minPrice and maxPrice swapped",
    );
  });

  it("returns one locally ranked item for single-result intent", async () => {
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl: makeFetch(), baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [
        {
          userNeed: "cheapest perfume",
          category: "fragrances",
          sort: "price_asc",
          resultIntent: "single",
          limit: 8,
        },
      ],
    });

    expect(output.groups[0].products).toHaveLength(1);
    expect(output.groups[0].products[0].id).toBe(4);
    expect(output.groups[0].retrievalMeta.renderedCount).toBe(1);
  });

  it("keeps list intent as a ranked result list", async () => {
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl: makeFetch(), baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [
        {
          userNeed: "cheap perfumes",
          category: "fragrances",
          sort: "price_asc",
          resultIntent: "list",
          limit: 2,
        },
      ],
    });

    expect(output.groups[0].products.map((product) => product.id)).toEqual([4, 3]);
    expect(output.groups[0].retrievalMeta.renderedCount).toBe(2);
  });

  it("hybrid retrieval merges and dedupes endpoint candidates", async () => {
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl: makeFetch(), baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [
        { userNeed: "laptops", category: "laptops", query: "laptop", limit: 8 },
      ],
    });

    expect(output.groups[0].retrievalMeta.mode).toBe("fallback");
    expect(new Set(output.groups[0].products.map((p) => p.id)).size).toBe(
      output.groups[0].products.length,
    );
  });

  it("weak search under three candidates falls back to full catalog ranking", async () => {
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl: makeFetch(), baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [{ userNeed: "red lipstick", query: "red lipstick" }],
    });

    expect(output.groups[0].retrievalMeta.mode).toBe("fallback");
    expect(output.groups[0].retrievalMeta.endpoints.map((e) => e.kind)).toContain(
      "full-catalog",
    );
    expect(output.groups[0].products[0].id).toBe(5);
  });

  it("does not retry 4xx responses", async () => {
    const fetchImpl = vi.fn(async () => json({ error: "nope" }, 404));
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl, baseUrl: "https://dummyjson.com/products" }),
    );

    await expect(
      executor.searchCatalog({ searches: [{ userNeed: "perfume", query: "perfume" }] }),
    ).resolves.toEqual({ groups: [], error: "catalog_unavailable" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("query-only searches never touch the category-list endpoint", async () => {
    const fetchImpl = makeFetch();
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl, baseUrl: "https://dummyjson.com/products" }),
    );

    const output = await executor.searchCatalog({
      searches: [{ userNeed: "perfume", query: "perfume" }],
    });

    expect(
      output.groups[0].retrievalMeta.endpoints.map((e) => e.kind),
    ).not.toContain("category-list");
    expect(
      fetchImpl.mock.calls.some((call) => call[0].toString().includes("category-list")),
    ).toBe(false);
  });

  it("propagates catalog_unavailable on repeated 500s", async () => {
    const fetchImpl = vi.fn(async () => json({ error: "nope" }, 500));
    const executor = new RetrievalExecutor(
      new CatalogClient({ fetchImpl, baseUrl: "https://dummyjson.com/products" }),
    );

    await expect(
      executor.searchCatalog({ searches: [{ userNeed: "perfume", query: "perfume" }] }),
    ).resolves.toEqual({ groups: [], error: "catalog_unavailable" });
  });
});
