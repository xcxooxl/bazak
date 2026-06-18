import {
  CATALOG_UNAVAILABLE,
  ENDPOINT_KIND,
  RETRIEVAL_MODE,
  SORT,
  type EndpointCall,
  type EndpointKind,
  type ProductCardViewModel,
  type RetrievalMeta,
  type SearchCatalogInput,
  type SearchCatalogOutput,
  type SearchResultGroup,
} from "../../src/lib/types";
import { smokeProductById } from "./catalog-fixture";

export type MockedChatSmokeScenario = {
  id: string;
  title: string;
  prompt: string;
  text: string;
  toolInput?: SearchCatalogInput;
  output?: SearchCatalogOutput;
  expected: {
    groupCount?: number;
    productCardCount: number;
    title?: string;
    price?: string;
    messageText?: string;
    noExactMatches?: boolean;
    debugText?: string;
  };
};

export const mockedChatSmokeScenarios: MockedChatSmokeScenario[] = [
  {
    id: "cheap-perfume",
    title: "cheap perfume renders catalog cards",
    prompt: "cheap perfume under $50",
    text: "Here are affordable fragrance options from the catalog.",
    toolInput: {
      searches: [
        {
          userNeed: "cheap perfume under $50",
          category: "fragrances",
          maxPrice: 50,
          sort: SORT.PRICE_ASC,
        },
      ],
    },
    output: {
      groups: [
        group({
          id: "group-1",
          label: "cheap perfume under $50",
          productIds: [4],
          meta: meta({
            mode: RETRIEVAL_MODE.CATEGORY,
            totalCandidates: 3,
            totalAfterFilters: 1,
            renderedCount: 1,
            sort: SORT.PRICE_ASC,
          }),
        }),
      ],
    },
    expected: {
      groupCount: 1,
      productCardCount: 1,
      title: "Calvin Klein CK One",
      price: "$39.99",
      debugText: "category",
    },
  },
  {
    id: "skin-care-under-30",
    title: "skin care repair and budget filtering",
    prompt: "skin care under $30",
    text: "I repaired the category and kept the results within budget.",
    toolInput: {
      searches: [
        {
          userNeed: "skin care under $30",
          category: "skincare",
          maxPrice: 30,
          sort: SORT.PRICE_ASC,
        },
      ],
    },
    output: {
      groups: [
        group({
          id: "group-1",
          label: "skin care under $30",
          productIds: [1, 5, 6],
          meta: meta({
            mode: RETRIEVAL_MODE.FALLBACK,
            endpoints: [
              endpoint(ENDPOINT_KIND.CATEGORY_LIST, "/category-list"),
              endpoint(ENDPOINT_KIND.CATEGORY, "/category/skin-care"),
              endpoint(ENDPOINT_KIND.FULL_CATALOG, "?limit=0"),
            ],
            totalCandidates: 8,
            totalAfterFilters: 3,
            renderedCount: 3,
            sort: SORT.PRICE_ASC,
            corrections: [
              'category "skincare" repaired to "skin-care"',
              "category produced 1 candidates; fallback full-catalog ranking used",
            ],
          }),
        }),
      ],
    },
    expected: {
      groupCount: 1,
      productCardCount: 3,
      title: "Hydrating Skin Care Serum",
      debugText: 'category "skincare" repaired to "skin-care"',
    },
  },
  {
    id: "multi-intent",
    title: "multi-intent response renders separate groups",
    prompt: "I need a laptop and headphones",
    text: "I split that into separate catalog groups.",
    toolInput: {
      searches: [
        { userNeed: "laptop", query: "laptop" },
        { userNeed: "headphones", query: "headphones", limit: 8 },
      ],
    },
    output: {
      groups: [
        group({
          id: "group-1",
          label: "laptop",
          productIds: [7],
          meta: meta({
            mode: RETRIEVAL_MODE.FALLBACK,
            totalCandidates: 8,
            totalAfterFilters: 8,
            renderedCount: 1,
          }),
        }),
        group({
          id: "group-2",
          label: "headphones",
          productIds: [8],
          meta: meta({
            mode: RETRIEVAL_MODE.FALLBACK,
            totalCandidates: 8,
            totalAfterFilters: 8,
            renderedCount: 1,
          }),
        }),
      ],
    },
    expected: {
      groupCount: 2,
      productCardCount: 2,
      title: "Laptop Pro 15",
      debugText: "fallback",
    },
  },
  {
    id: "near-misses",
    title: "empty matches show closest catalog items",
    prompt: "perfume by ImpossibleBrand",
    text: "No exact match, but here are nearby catalog items.",
    toolInput: {
      searches: [{ userNeed: "perfume by ImpossibleBrand", query: "perfume" }],
    },
    output: {
      groups: [
        group({
          id: "group-1",
          label: "perfume by ImpossibleBrand",
          productIds: [],
          nearMissIds: [3, 4, 2],
          meta: meta({
            mode: RETRIEVAL_MODE.SEARCH,
            totalCandidates: 3,
            totalAfterFilters: 0,
            renderedCount: 0,
          }),
        }),
      ],
    },
    expected: {
      groupCount: 1,
      productCardCount: 3,
      noExactMatches: true,
      title: "Dior J'adore",
    },
  },
  {
    id: "catalog-unavailable",
    title: "catalog unavailable renders friendly message",
    prompt: "cheap perfume",
    text: "The catalog is unavailable right now.",
    toolInput: { searches: [{ userNeed: "cheap perfume", query: "perfume" }] },
    output: { groups: [], error: CATALOG_UNAVAILABLE },
    expected: {
      productCardCount: 0,
      messageText: "The catalog is unavailable right now.",
    },
  },
  {
    id: "off-catalog",
    title: "off-catalog request stays text-only",
    prompt: "book me a flight to Tokyo",
    text: "I can only help with product discovery from the catalog.",
    expected: {
      productCardCount: 0,
      messageText: "I can only help with product discovery",
    },
  },
];

export const liveSmokePrompts = [
  {
    id: "live-cheap-perfume",
    prompt: "cheap perfume under $50",
    expectsCatalogResult: true,
  },
  {
    id: "live-multi-intent",
    prompt: "I need a laptop and headphones",
    expectsCatalogResult: true,
  },
  {
    id: "live-off-catalog",
    prompt: "book me a flight to Tokyo",
    expectsCatalogResult: false,
  },
];

function group({
  id,
  label,
  productIds,
  nearMissIds = [],
  meta,
}: {
  id: string;
  label: string;
  productIds: number[];
  nearMissIds?: number[];
  meta: RetrievalMeta;
}): SearchResultGroup {
  return {
    id,
    label,
    products: productIds.map(card),
    nearMisses: nearMissIds.map(card),
    retrievalMeta: meta,
  };
}

function card(id: number): ProductCardViewModel {
  const product = smokeProductById(id);
  return {
    ...product,
    description: product.description.slice(0, 200),
    rating: product.rating ?? 0,
  };
}

function meta(overrides: Partial<RetrievalMeta>): RetrievalMeta {
  return {
    mode: RETRIEVAL_MODE.SEARCH,
    endpoints: [endpoint(ENDPOINT_KIND.SEARCH, "/search?q=smoke")],
    totalCandidates: 1,
    totalAfterFilters: 1,
    renderedCount: 1,
    sort: SORT.RELEVANCE,
    corrections: [],
    ...overrides,
  };
}

function endpoint(kind: EndpointKind, path: string): EndpointCall {
  return {
    kind,
    url: `https://dummyjson.com/products${path}`,
  };
}
