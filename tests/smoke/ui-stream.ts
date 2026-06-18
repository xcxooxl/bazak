import { SEARCH_CATALOG_TOOL } from "../../src/lib/constants";
import type { SearchCatalogInput, SearchCatalogOutput } from "../../src/lib/types";

export function buildUiMessageStream({
  input,
  output,
  text,
}: {
  input?: SearchCatalogInput;
  output?: SearchCatalogOutput;
  text: string;
}) {
  const idSuffix = Math.random().toString(36).slice(2);
  const chunks: unknown[] = [
    { type: "start", messageId: `assistant-${idSuffix}` },
  ];

  if (input && output) {
    chunks.push(
      {
        type: "tool-input-available",
        toolCallId: `call-${idSuffix}`,
        toolName: SEARCH_CATALOG_TOOL,
        input,
      },
      {
        type: "tool-output-available",
        toolCallId: `call-${idSuffix}`,
        output,
      },
    );
  }

  chunks.push(
    { type: "text-start", id: `text-${idSuffix}` },
    { type: "text-delta", id: `text-${idSuffix}`, delta: text },
    { type: "text-end", id: `text-${idSuffix}` },
    { type: "finish", finishReason: "stop" },
  );

  return chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("");
}
