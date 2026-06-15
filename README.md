# Bazak AI Shopping Copilot

A local Next.js chat app for discovering DummyJSON products. The model handles language and tool planning; application code owns catalog retrieval, filtering, ranking, product rendering, conversation persistence, and deterministic tests.

## Setup

Use Node 22 and npm.

```bash
npm install
npm run dev
```

Open the URL printed by Next. `OPENAI_API_KEY` is read server-side from `.env`; it is never sent to the browser. To run deterministic checks:

```bash
npm run build
npm run test
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright install chromium
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test
```

Manual LLM evals are intentionally separate from CI-safe tests:

```bash
npm run eval
```

Do not run the eval script during install, build, or CI; it makes live OpenAI calls.

## Architecture

The app uses Next.js App Router, TypeScript, Tailwind, Zod, and Vercel AI SDK v5. The browser owns all conversation state. `/api/chat` is stateless: each request sends the last 12 messages plus a derived `shoppingContext`, then `streamText` runs `gpt-5.4-mini` with exactly one tool, `searchCatalog`.

I chose Vercel AI SDK because this assignment needs typed tool calls, streaming, and structured message parts so product widgets can render inline from tool results. It is thin enough that the retrieval and persistence decisions remain explicit in this repo.

I rejected a from-scratch chat loop because SSE streaming, tool-call plumbing, and message-part bookkeeping are commodity infrastructure. Building that manually would spend effort away from the actual judgment areas: retrieval, state, validation, and failure handling. I also rejected LangChain because this system has one tool, not a graph of agents or retrievers; its abstractions would add message types and callbacks without adding useful capability. I also avoided assistant-ui/CopilotKit/LibreChat because they bring opinionated UI and persistence/session models, while this assignment specifically asks for those choices to be defensible.

## Retrieval Strategy

The only model-visible tool is `searchCatalog`, implemented in [src/lib/retrieval.ts](src/lib/retrieval.ts). Each tool call can contain 1 to 4 searches, so a prompt like “I need a laptop and headphones” becomes separate result groups rather than one merged list.

The executor validates and repairs tool input, then chooses one of four modes. Category-only calls use `/products/category/{slug}?select=...`; query-only calls use `/products/search?q=...&select=...`; hybrid calls use both and dedupe by product id; vague input or weak retrieval with fewer than 3 candidates falls back to `/products?limit=0&select=...` and ranks locally. The fallback is intentional because DummyJSON search is keyword-only and weak on multi-word needs, but the mode shape still mirrors a production catalog where fetching everything would not be acceptable.

Filtering is local because DummyJSON does not provide the needed price, rating, or brand filters. Price bounds are inclusive, brand matches brand or title, and out-of-stock items are kept but ranked last. Ranking is lexicographic: in-stock first, then price/rating/token-match tie-breaks depending on sort. Ambiguous catalog requests get a broad search plus one clarification. Off-catalog requests should get no tool call. Multi-intent requests become multiple searches in one tool call.

Category slugs come from DummyJSON at runtime. A small synonym map is included both in the system prompt and in validation repair, so “skincare” becomes `skin-care`; unknown categories are dropped while preserving the query.

## Conversation And State

Persistence lives in `localStorage` under `bazak-copilot:v1`, implemented in [src/lib/storage.ts](src/lib/storage.ts). Stored messages include AI SDK tool result parts, which are the product snapshots. On refresh or conversation switch, product cards re-render from those saved parts without refetching, so the user sees exactly the products and prices originally returned.

There is no separate commerce-state store. `deriveShoppingContext(messages)` scans persisted tool parts to build structured context for reference resolution: groups in display order, product ids/titles/prices, and the selected product inferred from “I like <title>” messages. This avoids dual-write drift.

Corrupted or wrong-version storage falls back to an empty state and never crashes. Quota errors keep the in-memory conversation alive and show a non-blocking storage warning; deleting old conversations is the recovery path. If the user clears storage mid-conversation, React state continues until refresh; the next save recreates the key, but a refresh before that save loses the local-only conversation.

## Evaluation

Vitest covers deterministic behavior: category repair, filter and ranking rules, the weak-search fallback, retrieval metadata, catalog failure propagation, shopping context derivation, and storage corruption/quota behavior. The integration tests mock DummyJSON fetches, so they run offline and require no API key.

Playwright tests the app with `/api/chat` route interception and canned AI SDK UI stream chunks. It verifies typing a product request, rendering product cards with image and price, refresh persistence, creating a new conversation, sidebar listing, switching back, and restoring old cards without refetching.

The manual eval script checks model planning shape rather than exact wording: cheap perfume should become a fragrances search sorted by price, skin care under $30 should set `maxPrice`, multi-intent should split, flight booking should avoid tools, and reference/ambiguity cases should behave from seeded context. It runs each case three times and reports pass rate. These evals catch prompt/planning regressions; they do not catch UI regressions or exact answer tone. Unit tests catch deterministic code regressions; they cannot prove the model will always choose the intended tool shape.

## Known Limitations

DummyJSON search is not semantic. The fallback plus local token ranking is acceptable for a 194-product demo catalog, but a production version would add embeddings or a real search backend.

Reference resolution is delegated to the model reading `shoppingContext`. Validation prevents rendering hallucinated ids, but it cannot prevent a wrong-but-real choice every time; evals reduce that risk but do not eliminate it.

`localStorage` is single-browser, single-device, and size-limited. Snapshot trimming helps, but it is not a replacement for authenticated server-side storage. There is no mid-stream resume, so killing a stream can lose that one assistant reply. The single-tool interface also does not expose pagination or checkout flows.
