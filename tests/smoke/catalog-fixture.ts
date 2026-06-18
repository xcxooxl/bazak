import type { Product } from "../../src/lib/types";
import { products as fixtureProducts } from "../fixtures/products";

export const SMOKE_IMAGE_SRC =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

export const smokeProducts: Product[] = fixtureProducts.map((product) => ({
  ...product,
  thumbnail: SMOKE_IMAGE_SRC,
}));

export function smokeProductById(id: number): Product {
  const product = smokeProducts.find((candidate) => candidate.id === id);
  if (!product) throw new Error(`Unknown smoke product id: ${id}`);
  return product;
}
