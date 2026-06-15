/**
 * App-wide string constants.
 *
 * Centralizes the AI SDK protocol strings, the OpenAI model id, and catalog
 * data values so a rename happens in one place instead of silently desyncing
 * across the route, storage, context derivation, and UI.
 *
 * Domain value-unions tied to the data model (sort, retrieval mode, endpoint
 * kind, catalog error) live in `types.ts` next to their types and Zod schemas.
 */

/** Name of the single catalog-search tool exposed to the model. */
export const SEARCH_CATALOG_TOOL = "searchCatalog";

/**
 * UIMessage part type for the tool, per the AI SDK convention `tool-${name}`.
 * Derived from SEARCH_CATALOG_TOOL so renaming the tool updates both at once.
 */
export const SEARCH_CATALOG_PART_TYPE = `tool-${SEARCH_CATALOG_TOOL}` as const;

/** AI SDK tool-invocation state once a tool result is ready to render. */
export const TOOL_STATE_OUTPUT_AVAILABLE = "output-available";

/** OpenAI model for chat + evals (assignment allows gpt-5.4-mini, gpt-5.4-nano). */
export const CHAT_MODEL = "gpt-5.4-mini";

/** DummyJSON product availability values. */
export const AVAILABILITY = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low Stock",
  OUT_OF_STOCK: "Out of Stock",
} as const;
export type Availability = (typeof AVAILABILITY)[keyof typeof AVAILABILITY];
