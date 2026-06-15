import { openai } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  streamText,
  stepCountIs,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { CHAT_MODEL, SEARCH_CATALOG_TOOL } from "@/lib/constants";
import { RetrievalExecutor } from "@/lib/retrieval";
import { buildSystemPrompt } from "@/lib/system-prompt";
import {
  searchCatalogInputSchema,
  type SearchCatalogOutput,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const requestSchema = z.object({
  messages: z.array(z.custom<UIMessage>()).default([]),
  shoppingContext: z
    .object({
      shownGroups: z.array(
        z.object({
          groupLabel: z.string(),
          products: z.array(
            z.object({
              id: z.number(),
              title: z.string(),
              price: z.number(),
              brand: z.string().optional(),
              category: z.string(),
              rating: z.number(),
            }),
          ),
        }),
      ),
      latestGroup: z
        .object({
          groupLabel: z.string(),
          products: z.array(
            z.object({
              id: z.number(),
              title: z.string(),
              price: z.number(),
              brand: z.string().optional(),
              category: z.string(),
              rating: z.number(),
            }),
          ),
        })
        .nullable(),
      selectedProduct: z
        .object({
          id: z.number(),
          title: z.string(),
          price: z.number(),
          brand: z.string().optional(),
          category: z.string(),
          rating: z.number(),
        })
        .nullable(),
    })
    .default({ shownGroups: [], latestGroup: null, selectedProduct: null }),
});

const retrievalExecutor = new RetrievalExecutor();

export async function POST(request: Request) {
  const body = requestSchema.parse(await request.json());

  const system = buildSystemPrompt(body.shoppingContext);
  const result = streamText({
    model: openai(CHAT_MODEL),
    system,
    messages: convertToModelMessages(body.messages.slice(-12)),
    stopWhen: stepCountIs(3),
    maxRetries: 1,
    tools: {
      [SEARCH_CATALOG_TOOL]: {
        description:
          "Search the DummyJSON product catalog. Use this for product discovery only.",
        inputSchema: searchCatalogInputSchema,
        execute: async (input): Promise<SearchCatalogOutput> =>
          retrievalExecutor.searchCatalog(input),
      },
    },
  });

  return result.toUIMessageStreamResponse({
    onError: () =>
      "I could not reach the assistant right now. Your message is still here, so you can retry.",
  });
}
