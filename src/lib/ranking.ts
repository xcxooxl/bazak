import { AVAILABILITY } from "./constants";
import { SORT, type Product, type SearchSort } from "./types";

export function isInStock(product: Pick<Product, "availabilityStatus" | "stock">) {
  return (
    product.availabilityStatus !== AVAILABILITY.OUT_OF_STOCK &&
    product.stock !== 0
  );
}

export function tokenize(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

export function tokenMatchCount(product: Product, query: string | undefined): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 0;

  const titleTokens = new Set(tokenize(product.title));
  const secondaryTokens = new Set(
    [
      product.description,
      product.brand,
      product.category,
      ...(product.tags ?? []),
    ].flatMap(tokenize),
  );

  return tokens.reduce((count, token) => {
    const titleScore = titleTokens.has(token) ? 2 : 0;
    const secondaryScore = secondaryTokens.has(token) ? 1 : 0;
    return count + titleScore + secondaryScore;
  }, 0);
}

const availabilitySortPriority = (product: Product) => (isInStock(product) ? 0 : 1);
const rating = (product: Product) => product.rating ?? 0;

export function compareProducts(
  sort: SearchSort,
  query: string | undefined,
): (a: Product, b: Product) => number {
  return (a, b) => {
    const availabilityPriority =
      availabilitySortPriority(a) - availabilitySortPriority(b);
    if (availabilityPriority !== 0) return availabilityPriority;

    if (sort === SORT.PRICE_ASC) {
      return a.price - b.price || rating(b) - rating(a) || a.id - b.id;
    }

    if (sort === SORT.PRICE_DESC) {
      return b.price - a.price || rating(b) - rating(a) || a.id - b.id;
    }

    if (sort === SORT.RATING_DESC) {
      return rating(b) - rating(a) || a.price - b.price || a.id - b.id;
    }

    if (query) {
      const tokenDelta = tokenMatchCount(b, query) - tokenMatchCount(a, query);
      if (tokenDelta !== 0) return tokenDelta;
    }

    return rating(b) - rating(a) || a.price - b.price || a.id - b.id;
  };
}

export function rankProducts(
  products: Product[],
  sort: SearchSort,
  query?: string,
): Product[] {
  return [...products].sort(compareProducts(sort, query));
}
