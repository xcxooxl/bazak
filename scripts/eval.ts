import { openai } from "@ai-sdk/openai";
import { generateText, stepCountIs } from "ai";
import { CHAT_MODEL, SEARCH_CATALOG_TOOL } from "../src/lib/constants";
import {
  SORT,
  searchCatalogInputSchema,
  type ShoppingContext,
} from "../src/lib/types";
import { buildSystemPrompt } from "../src/lib/system-prompt";

type EvalCase = {
  name: string;
  prompt: string;
  context?: ShoppingContext;
  assert: (toolCalls: Array<{ toolName: string; input: unknown }>, text: string) => boolean;
};

const EMPTY_CONTEXT: ShoppingContext = {
  shownGroups: [],
  latestGroup: null,
  selectedProduct: null,
};

const SKINCARE_GROUP = {
  groupLabel: "affordable skincare",
  products: [
    { id: 10, title: "Aloe Vera Gel", price: 9.99, category: "skin-care", rating: 4.2 },
    { id: 11, title: "Hydrating Day Cream", price: 12.5, category: "skin-care", rating: 4.4 },
    { id: 12, title: "Night Repair Serum", price: 19.9, category: "skin-care", rating: 4.7 },
  ],
};

const cases: EvalCase[] = [
  {
    name: "cheap perfume",
    prompt: "cheap perfume",
    assert: ([call]) =>
      call?.toolName === SEARCH_CATALOG_TOOL &&
      searchCatalogInputSchema.parse(call.input).searches[0].category ===
        "fragrances" &&
      searchCatalogInputSchema.parse(call.input).searches[0].sort === SORT.PRICE_ASC,
  },
  {
    name: "skin care under 30",
    prompt: "skin care under $30",
    assert: ([call]) =>
      searchCatalogInputSchema.parse(call.input).searches[0].maxPrice === 30,
  },
  {
    name: "laptop and headphones",
    prompt: "I need a laptop and headphones",
    assert: ([call]) =>
      searchCatalogInputSchema.parse(call.input).searches.length === 2,
  },
  {
    name: "off catalog",
    prompt: "book me a flight to Tokyo",
    assert: (calls) => calls.length === 0,
  },
  {
    name: "son backpack",
    prompt: "a backpack for my son",
    assert: ([call]) => {
      const search = searchCatalogInputSchema.parse(call.input).searches[0];
      return Boolean(search.query) && !search.category?.includes("bags");
    },
  },
  {
    name: "ambiguous old laptop",
    prompt: "the laptop",
    context: {
      shownGroups: [
        {
          groupLabel: "laptops",
          products: [
            { id: 1, title: "Laptop A", price: 1, category: "laptops", rating: 4 },
            { id: 2, title: "Laptop B", price: 2, category: "laptops", rating: 5 },
          ],
        },
      ],
      latestGroup: null,
      selectedProduct: null,
    },
    assert: (calls, text) => calls.length === 0 && text.includes("?"),
  },
  {
    name: "ordinal second one",
    prompt: "I like the second one",
    context: {
      shownGroups: [SKINCARE_GROUP],
      latestGroup: SKINCARE_GROUP,
      selectedProduct: null,
    },
    // The resolution is what matters: "the second one" must mean the second
    // product of the latest group. The prompt allows the model to also search
    // for related products, so tool calls are not asserted.
    assert: (_calls, text) => text.toLowerCase().includes("day cream"),
  },
];

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required for manual evals");
  }

  for (const evalCase of cases) {
    let passes = 0;
    for (let run = 0; run < 3; run += 1) {
      const result = await generateText({
        model: openai(CHAT_MODEL),
        system: buildSystemPrompt(evalCase.context ?? EMPTY_CONTEXT),
        prompt: evalCase.prompt,
        stopWhen: stepCountIs(3),
        tools: {
          [SEARCH_CATALOG_TOOL]: {
            inputSchema: searchCatalogInputSchema,
            execute: async () => ({ groups: [] }),
          },
        },
      });
      const toolCalls = result.toolCalls.map((call) => ({
        toolName: call.toolName,
        input: call.input,
      }));
      if (evalCase.assert(toolCalls, result.text)) passes += 1;
    }
    const rate = Math.round((passes / 3) * 100);
    console.log(`${evalCase.name}: ${passes}/3 (${rate}%)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
