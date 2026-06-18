"use client";

import type { RetrievalMeta } from "@/lib/types";

export function DebugPanel({ meta }: { meta: RetrievalMeta }) {
  return (
    <details
      data-testid="debug-panel"
      className="group mt-3 rounded-lg border border-line bg-surface-muted/60 text-xs text-muted"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 font-medium text-foreground/70 transition select-none hover:text-foreground">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="h-3.5 w-3.5 transition group-open:rotate-90"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7.5 5l5 5-5 5" />
        </svg>
        Retrieval debug
        <span className="ml-1 rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] tracking-tight text-muted">
          {meta.mode}
        </span>
      </summary>

      <div className="space-y-3 border-t border-line px-3 py-3">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <DebugStat label="Candidates" value={meta.totalCandidates} />
          <DebugStat label="After filters" value={meta.totalAfterFilters} />
          <DebugStat label="Rendered" value={meta.renderedCount} />
          <DebugStat label="Sort" value={meta.sort} />
        </dl>

        <div>
          <p className="mb-1 font-medium text-foreground/70">Endpoints</p>
          <ul className="space-y-1">
            {meta.endpoints.map((endpoint, index) => (
              <li
                key={`${endpoint.kind}-${index}`}
                className="flex flex-col gap-0.5 rounded bg-surface px-2 py-1.5 sm:flex-row sm:items-baseline sm:gap-2"
              >
                <span className="shrink-0 font-mono text-[10px] font-medium uppercase tracking-wide text-accent">
                  {endpoint.kind}
                </span>
                <span className="break-all font-mono text-[10px] text-muted">
                  {endpoint.url}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {meta.corrections.length > 0 ? (
          <div>
            <p className="mb-1 font-medium text-foreground/70">Corrections</p>
            <ul className="space-y-1">
              {meta.corrections.map((correction, index) => (
                <li
                  key={index}
                  className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800"
                >
                  {correction}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </details>
  );
}

function DebugStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md bg-surface px-2 py-1.5">
      <dt className="text-[10px] uppercase tracking-wide text-subtle">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs font-medium text-foreground">
        {value}
      </dd>
    </div>
  );
}
