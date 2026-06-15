import { repairCategorySlug } from "./categories";
import { CatalogClient, CatalogUnavailableError } from "./catalog-client";
import { rankProducts } from "./ranking";
import {
  CATALOG_UNAVAILABLE,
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

const FALLBACK_THRESHOLD = 3;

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
    const limit = search.limit ?? 6;
    const query = search.query?.trim();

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

    let category: string | undefined;
    if (search.category) {
      const categoryList = await this.client.getCategoryList();
      endpoints.push(categoryList.endpoint);
      const repaired = repairCategorySlug(search.category, categoryList.categories);
      corrections.push(...repaired.corrections);
      category = repaired.category;
    }

    let mode: RetrievalMode =
      category && query
        ? RETRIEVAL_MODE.HYBRID
        : category
          ? RETRIEVAL_MODE.CATEGORY
          : query
            ? RETRIEVAL_MODE.SEARCH
            : RETRIEVAL_MODE.FALLBACK;
    let candidates: Product[] = [];

    if (mode === RETRIEVAL_MODE.CATEGORY) {
      const result = await this.client.getByCategory(category!);
      endpoints.push(result.endpoint);
      candidates = result.products;
    } else if (mode === RETRIEVAL_MODE.SEARCH) {
      const result = await this.client.search(query!);
      endpoints.push(result.endpoint);
      candidates = result.products;
    } else if (mode === RETRIEVAL_MODE.HYBRID) {
      const [categoryResult, searchResult] = await Promise.all([
        this.client.getByCategory(category!),
        this.client.search(query!),
      ]);
      endpoints.push(categoryResult.endpoint, searchResult.endpoint);
      candidates = dedupeProducts([...categoryResult.products, ...searchResult.products]);
    }

    if (mode === RETRIEVAL_MODE.FALLBACK || candidates.length < FALLBACK_THRESHOLD) {
      if (mode !== RETRIEVAL_MODE.FALLBACK) {
        corrections.push(
          `${mode} produced ${candidates.length} candidates; fallback full-catalog ranking used`,
        );
      }
      mode = RETRIEVAL_MODE.FALLBACK;
      const fallback = await this.client.getFullCatalog();
      endpoints.push(fallback.endpoint);
      candidates = fallback.products;
    }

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
