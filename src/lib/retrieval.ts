import { repairCategorySlug } from "./categories";
import { CatalogClient, CatalogUnavailableError } from "./catalog-client";
import { rankProducts } from "./ranking";
import {
  CATALOG_UNAVAILABLE,
  RESULT_INTENT,
  RETRIEVAL_MODE,
  SORT,
  type EndpointCall,
  type Product,
  type ProductCardViewModel,
  type RetrievalMode,
  type SearchCatalogInput,
  type SearchCatalogOutput,
  type SearchSpec,
  type SearchSort,
} from "./types";

const MIN_CANDIDATES_BEFORE_FALLBACK = 3;
const DEFAULT_RESULT_LIMIT = 6;
const SINGLE_RESULT_LIMIT = 1;

type PriceBounds = {
  minPrice?: number;
  maxPrice?: number;
};

type CandidateSearch = {
  category?: string;
  query?: string;
};

export class RetrievalExecutor {
  constructor(private readonly client = new CatalogClient()) {}

  async searchCatalog(input: SearchCatalogInput): Promise<SearchCatalogOutput> {
    try {
      const groups = await Promise.all(
        input.searches.map((search, index) => this.executeSearch(search, index)),
      );
      return { groups };
    } catch (error) {
      if (error instanceof CatalogUnavailableError) {
        return { groups: [], error: CATALOG_UNAVAILABLE };
      }
      throw error;
    }
  }

  private async executeSearch(search: SearchSpec, index: number) {
    const endpoints: EndpointCall[] = [];
    const corrections: string[] = [];
    const sort: SearchSort = search.sort ?? SORT.RELEVANCE;
    const limit = resultLimit(search);
    const query = search.query?.trim();
    const { minPrice, maxPrice } = normalizePriceBounds(search, corrections);
    const category = await this.resolveCategory(search.category, endpoints, corrections);

    let mode = selectRetrievalMode({ category, query });
    let candidates = await this.fetchCandidatesForMode(
      mode,
      { category, query },
      endpoints,
    );
    ({ mode, candidates } = await this.useFallbackCatalogIfNeeded(
      mode,
      candidates,
      endpoints,
      corrections,
    ));

    const filtered = applyFilters(candidates, {
      minPrice,
      maxPrice,
      minRating: search.minRating,
      brand: search.brand,
    });
    const ranked = rankProducts(filtered, sort, query);
    const products = ranked.slice(0, limit).map(toCardViewModel);
    const nearMisses =
      products.length === 0
        ? rankProducts(candidates, sort, query).slice(0, 3).map(toCardViewModel)
        : [];

    return {
      id: `group-${index + 1}`,
      label: search.userNeed,
      products,
      nearMisses,
      retrievalMeta: {
        mode,
        endpoints,
        totalCandidates: candidates.length,
        totalAfterFilters: filtered.length,
        renderedCount: products.length,
        sort,
        corrections,
      },
    };
  }

  private async resolveCategory(
    requestedCategory: string | undefined,
    endpoints: EndpointCall[],
    corrections: string[],
  ): Promise<string | undefined> {
    if (!requestedCategory) return undefined;

    const categoryList = await this.client.getCategoryList();
    endpoints.push(categoryList.endpoint);

    const repaired = repairCategorySlug(requestedCategory, categoryList.categories);
    corrections.push(...repaired.corrections);
    return repaired.category;
  }

  private async fetchCandidatesForMode(
    mode: RetrievalMode,
    search: CandidateSearch,
    endpoints: EndpointCall[],
  ): Promise<Product[]> {
    if (mode === RETRIEVAL_MODE.CATEGORY && search.category) {
      const result = await this.client.getByCategory(search.category);
      endpoints.push(result.endpoint);
      return result.products;
    }

    if (mode === RETRIEVAL_MODE.SEARCH && search.query) {
      const result = await this.client.search(search.query);
      endpoints.push(result.endpoint);
      return result.products;
    }

    if (mode === RETRIEVAL_MODE.HYBRID && search.category && search.query) {
      const [categoryResult, searchResult] = await Promise.all([
        this.client.getByCategory(search.category),
        this.client.search(search.query),
      ]);
      endpoints.push(categoryResult.endpoint, searchResult.endpoint);
      return dedupeProducts([...categoryResult.products, ...searchResult.products]);
    }

    return [];
  }

  private async useFallbackCatalogIfNeeded(
    mode: RetrievalMode,
    candidates: Product[],
    endpoints: EndpointCall[],
    corrections: string[],
  ): Promise<{ mode: RetrievalMode; candidates: Product[] }> {
    const shouldUseFallbackCatalog =
      mode === RETRIEVAL_MODE.FALLBACK ||
      candidates.length < MIN_CANDIDATES_BEFORE_FALLBACK;

    if (!shouldUseFallbackCatalog) return { mode, candidates };

    if (mode !== RETRIEVAL_MODE.FALLBACK) {
      corrections.push(
        `${mode} produced ${candidates.length} candidates; fallback full-catalog ranking used`,
      );
    }

    const fallback = await this.client.getFullCatalog();
    endpoints.push(fallback.endpoint);
    return { mode: RETRIEVAL_MODE.FALLBACK, candidates: fallback.products };
  }
}

function normalizePriceBounds(search: SearchSpec, corrections: string[]): PriceBounds {
  let minPrice = search.minPrice;
  let maxPrice = search.maxPrice;

  if (
    typeof minPrice === "number" &&
    typeof maxPrice === "number" &&
    minPrice > maxPrice
  ) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
    corrections.push("minPrice and maxPrice swapped");
  }

  return { minPrice, maxPrice };
}

function resultLimit(search: SearchSpec) {
  if (search.resultIntent === RESULT_INTENT.SINGLE) return SINGLE_RESULT_LIMIT;
  return search.limit ?? DEFAULT_RESULT_LIMIT;
}

function selectRetrievalMode(search: CandidateSearch): RetrievalMode {
  if (search.category && search.query) return RETRIEVAL_MODE.HYBRID;
  if (search.category) return RETRIEVAL_MODE.CATEGORY;
  if (search.query) return RETRIEVAL_MODE.SEARCH;
  return RETRIEVAL_MODE.FALLBACK;
}

function dedupeProducts(products: Product[]): Product[] {
  return [...new Map(products.map((product) => [product.id, product])).values()];
}

function applyFilters(
  products: Product[],
  filters: {
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    brand?: string;
  },
): Product[] {
  const brand = filters.brand?.toLowerCase();
  return products.filter((product) => {
    if (typeof filters.minPrice === "number" && product.price < filters.minPrice) {
      return false;
    }
    if (typeof filters.maxPrice === "number" && product.price > filters.maxPrice) {
      return false;
    }
    if (
      typeof filters.minRating === "number" &&
      (product.rating ?? 0) < filters.minRating
    ) {
      return false;
    }
    if (brand) {
      const haystack = `${product.brand ?? ""} ${product.title}`.toLowerCase();
      if (!haystack.includes(brand)) return false;
    }
    return true;
  });
}

export function toCardViewModel(product: Product): ProductCardViewModel {
  return {
    ...product,
    description: product.description.slice(0, 200),
    rating: product.rating ?? 0,
  };
}

export const __testing = {
  applyFilters,
  dedupeProducts,
};
