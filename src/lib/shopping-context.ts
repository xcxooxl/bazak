import type {
  ProductCardViewModel,
  SearchCatalogOutput,
  ShoppingContext,
  ShoppingContextProduct,
} from "./types";
import type { UIMessage } from "ai";
import {
  SEARCH_CATALOG_PART_TYPE,
  TOOL_STATE_OUTPUT_AVAILABLE,
} from "./constants";

const MAX_CONTEXT_GROUPS = 12;

export function deriveShoppingContext(messages: UIMessage[]): ShoppingContext {
  const shownGroups: ShoppingContext["shownGroups"] = [];
  const allProducts = new Map<string, ShoppingContextProduct>();
  let selectedProduct: ShoppingContextProduct | null = null;

  // Replay messages in order: assistant tool results add to the catalog seen
  // so far; a later "I like ..." can only resolve against products shown above.
  for (const message of messages) {
    if (message.role === "assistant") {
      for (const group of searchCatalogGroups(message)) {
        const products = group.products.map(toContextProduct);
        for (const product of products) {
          allProducts.set(product.title.toLowerCase(), product);
        }
        shownGroups.push({ groupLabel: group.label, products });
      }
      continue;
    }

    if (message.role === "user") {
      const likedProductPhrase = extractLikedProductPhrase(userText(message));
      if (likedProductPhrase) {
        selectedProduct = resolveSelectedProduct(
          likedProductPhrase,
          allProducts,
          selectedProduct,
        );
      }
    }
  }

  // Only the rendered groups are capped; allProducts above stays unbounded so a
  // "liked" product from an early group can still be resolved.
  const boundedGroups = shownGroups.slice(-MAX_CONTEXT_GROUPS);
  return {
    shownGroups: boundedGroups,
    latestGroup: boundedGroups.at(-1) ?? null,
    selectedProduct,
  };
}

/** Result groups from every completed searchCatalog tool call in one message. */
function searchCatalogGroups(message: UIMessage): SearchCatalogOutput["groups"] {
  const groups: SearchCatalogOutput["groups"] = [];
  for (const part of message.parts) {
    if (
      part.type === SEARCH_CATALOG_PART_TYPE &&
      part.state === TOOL_STATE_OUTPUT_AVAILABLE &&
      isSearchCatalogOutput(part.output)
    ) {
      groups.push(...part.output.groups);
    }
  }
  return groups;
}

/** All text parts of a message joined and lowercased for matching. */
function userText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ")
    .toLowerCase();
}

/** The phrase after "i like ", or null when the message isn't a preference. */
function extractLikedProductPhrase(text: string): string | null {
  return text.match(/\bi like (.+)$/)?.[1]?.trim() ?? null;
}

/** Exact title match, else first partial title match, else keep current. */
function resolveSelectedProduct(
  liked: string,
  allProducts: Map<string, ShoppingContextProduct>,
  current: ShoppingContextProduct | null,
): ShoppingContextProduct | null {
  const exact = allProducts.get(liked);
  if (exact) return exact;

  const partial = [...allProducts.values()].find((product) =>
    product.title.toLowerCase().includes(liked),
  );
  return partial ?? current;
}

function toContextProduct(product: ProductCardViewModel): ShoppingContextProduct {
  return {
    id: product.id,
    title: product.title,
    price: product.price,
    brand: product.brand,
    category: product.category,
    rating: product.rating,
  };
}

function isSearchCatalogOutput(value: unknown): value is SearchCatalogOutput {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as SearchCatalogOutput).groups)
  );
}
