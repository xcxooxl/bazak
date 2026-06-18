import type { UIMessage } from "ai";
import { z } from "zod";

export const SORT_VALUES = [
  "relevance",
  "price_asc",
  "price_desc",
  "rating_desc",
] as const;
export type SearchSort = (typeof SORT_VALUES)[number];

export const RESULT_INTENT_VALUES = ["single", "list"] as const;
export type SearchResultIntent = (typeof RESULT_INTENT_VALUES)[number];

/** Named accessors for sort values; `satisfies` keeps them valid SearchSorts. */
export const SORT = {
  RELEVANCE: "relevance",
  PRICE_ASC: "price_asc",
  PRICE_DESC: "price_desc",
  RATING_DESC: "rating_desc",
} as const satisfies Record<string, SearchSort>;

export const RESULT_INTENT = {
  SINGLE: "single",
  LIST: "list",
} as const satisfies Record<string, SearchResultIntent>;

export const searchCatalogInputSchema = z.object({
  searches: z
    .array(
      z.object({
        userNeed: z.string().min(1),
        query: z.string().trim().min(1).optional(),
        category: z.string().trim().min(1).optional(),
        minPrice: z.number().finite().optional(),
        maxPrice: z.number().finite().optional(),
        minRating: z.number().finite().optional(),
        brand: z.string().trim().min(1).optional(),
        sort: z.enum(SORT_VALUES).optional(),
        resultIntent: z.enum(RESULT_INTENT_VALUES).optional(),
        limit: z.number().int().min(1).max(8).optional(),
      }),
    )
    .min(1)
    .max(4),
});

export type SearchCatalogInput = z.infer<typeof searchCatalogInputSchema>;
export type SearchSpec = SearchCatalogInput["searches"][number];

export const productSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().default(""),
  price: z.number(),
  discountPercentage: z.number().optional(),
  rating: z.number().optional(),
  brand: z.string().optional(),
  category: z.string(),
  thumbnail: z.string().optional(),
  availabilityStatus: z.string().optional(),
  stock: z.number().optional(),
  tags: z.array(z.string()).optional(),
});

export type Product = z.infer<typeof productSchema>;

export type ProductCardViewModel = Product & {
  rating: number;
  description: string;
};

export const RETRIEVAL_MODE = {
  CATEGORY: "category",
  SEARCH: "search",
  HYBRID: "hybrid",
  FALLBACK: "fallback",
} as const;
export type RetrievalMode = (typeof RETRIEVAL_MODE)[keyof typeof RETRIEVAL_MODE];

export const ENDPOINT_KIND = {
  CATEGORY: "category",
  SEARCH: "search",
  FULL_CATALOG: "full-catalog",
  CATEGORY_LIST: "category-list",
} as const;
export type EndpointKind = (typeof ENDPOINT_KIND)[keyof typeof ENDPOINT_KIND];

export type EndpointCall = {
  kind: EndpointKind;
  url: string;
};

export type RetrievalMeta = {
  mode: RetrievalMode;
  endpoints: EndpointCall[];
  totalCandidates: number;
  totalAfterFilters: number;
  renderedCount: number;
  sort: SearchSort;
  corrections: string[];
};

export type SearchResultGroup = {
  id: string;
  label: string;
  products: ProductCardViewModel[];
  nearMisses: ProductCardViewModel[];
  retrievalMeta: RetrievalMeta;
};

export const CATALOG_UNAVAILABLE = "catalog_unavailable";

export type SearchCatalogOutput = {
  groups: SearchResultGroup[];
  error?: typeof CATALOG_UNAVAILABLE;
};

export type ShoppingContextProduct = Pick<
  ProductCardViewModel,
  "id" | "title" | "price" | "brand" | "category" | "rating"
>;

export type ShoppingContextGroup = {
  groupLabel: string;
  products: ShoppingContextProduct[];
};

export type ShoppingContext = {
  shownGroups: ShoppingContextGroup[];
  latestGroup: ShoppingContextGroup | null;
  selectedProduct: ShoppingContextProduct | null;
};

export type StoredConversation = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: UIMessage[];
};

export type StoredState = {
  version: 1;
  activeConversationId: string | null;
  conversations: StoredConversation[];
};

export const emptyStoredState = (): StoredState => ({
  version: 1,
  activeConversationId: null,
  conversations: [],
});

export type CatalogUnavailableOutput = {
  groups: [];
  error: typeof CATALOG_UNAVAILABLE;
};
