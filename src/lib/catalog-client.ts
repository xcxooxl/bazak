import {
  ENDPOINT_KIND,
  productSchema,
  type EndpointCall,
  type Product,
} from "./types";

const SELECT_FIELDS = [
  "id",
  "title",
  "description",
  "price",
  "discountPercentage",
  "rating",
  "brand",
  "category",
  "thumbnail",
  "availabilityStatus",
  "stock",
  "tags",
].join(",");

const productsResponseSchema = productSchema.array();
const MAX_FETCH_ATTEMPTS = 2;
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_FULL_CATALOG_TTL_MS = 5 * 60 * 1000;

type ProductsEnvelope = {
  products?: unknown;
};

export class CatalogUnavailableError extends Error {
  constructor(message: string, public cause?: unknown) {
    super(message);
    this.name = "CatalogUnavailableError";
  }
}

export type FetchLike = typeof fetch;

export class CatalogClient {
  private categoriesCache: string[] | null = null;
  private fullCatalogCache: { products: Product[]; expiresAt: number } | null = null;

  constructor(
    private readonly options: {
      baseUrl?: string;
      fetchImpl?: FetchLike;
      timeoutMs?: number;
      fullCatalogTtlMs?: number;
      now?: () => number;
    } = {},
  ) {}

  get baseUrl() {
    return this.options.baseUrl ?? "https://dummyjson.com/products";
  }

  async getCategoryList(): Promise<{ categories: string[]; endpoint: EndpointCall }> {
    const url = `${this.baseUrl}/category-list`;
    if (this.categoriesCache) {
      return {
        categories: this.categoriesCache,
        endpoint: { kind: ENDPOINT_KIND.CATEGORY_LIST, url },
      };
    }

    const json = await this.fetchJson(url);
    if (!Array.isArray(json) || !json.every((item) => typeof item === "string")) {
      throw new CatalogUnavailableError("Invalid category-list response");
    }
    this.categoriesCache = json;
    return { categories: json, endpoint: { kind: ENDPOINT_KIND.CATEGORY_LIST, url } };
  }

  async getByCategory(slug: string): Promise<{ products: Product[]; endpoint: EndpointCall }> {
    const url = this.withSelectedFields(
      `${this.baseUrl}/category/${encodeURIComponent(slug)}`,
    );
    return {
      products: this.parseProducts(await this.fetchJson(url)),
      endpoint: { kind: ENDPOINT_KIND.CATEGORY, url },
    };
  }

  async search(query: string): Promise<{ products: Product[]; endpoint: EndpointCall }> {
    const url = this.withSelectedFields(`${this.baseUrl}/search`, { q: query });
    return {
      products: this.parseProducts(await this.fetchJson(url)),
      endpoint: { kind: ENDPOINT_KIND.SEARCH, url },
    };
  }

  async getFullCatalog(): Promise<{ products: Product[]; endpoint: EndpointCall }> {
    const url = this.withSelectedFields(this.baseUrl, { limit: "0" });
    const now = this.options.now?.() ?? Date.now();
    if (this.fullCatalogCache && this.fullCatalogCache.expiresAt > now) {
      return {
        products: this.fullCatalogCache.products,
        endpoint: { kind: ENDPOINT_KIND.FULL_CATALOG, url },
      };
    }

    const products = this.parseProducts(await this.fetchJson(url));
    this.fullCatalogCache = {
      products,
      expiresAt: now + (this.options.fullCatalogTtlMs ?? DEFAULT_FULL_CATALOG_TTL_MS),
    };
    return { products, endpoint: { kind: ENDPOINT_KIND.FULL_CATALOG, url } };
  }

  private withSelectedFields(base: string, params: Record<string, string> = {}) {
    const url = new URL(base);
    url.searchParams.set("select", SELECT_FIELDS);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    return url.toString();
  }

  private parseProducts(json: unknown): Product[] {
    const rawProducts = Array.isArray(json)
      ? json
      : (json as ProductsEnvelope | null)?.products;
    return productsResponseSchema.parse(rawProducts);
  }

  private async fetchJson(url: string): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 0; attempt < MAX_FETCH_ATTEMPTS; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      );

      try {
        const response = await (this.options.fetchImpl ?? fetch)(url, {
          signal: controller.signal,
        });
        if (response.ok) return await response.json();
        if (response.status < 500) {
          throw new CatalogUnavailableError(`Catalog returned ${response.status}`);
        }
        lastError = new Error(`Catalog returned ${response.status}`);
      } catch (error) {
        // 4xx responses raise CatalogUnavailableError above; they are not
        // transient, so they must escape the retry loop instead of feeding it.
        if (error instanceof CatalogUnavailableError) throw error;
        lastError = error;
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new CatalogUnavailableError("Catalog unavailable after retry", lastError);
  }
}
