"use client";

import type { ProductCardViewModel, SearchCatalogOutput } from "@/lib/types";
import { DebugPanel } from "./DebugPanel";
import { ProductCard } from "./ProductCard";

export function ProductResults({
  groups,
  onSelect,
}: {
  groups: SearchCatalogOutput["groups"];
  onSelect?: (p: ProductCardViewModel) => void;
}) {
  const handleSelect = onSelect ?? (() => undefined);

  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const hasExactMatches = group.products.length > 0;
        const displayedProducts = hasExactMatches
          ? group.products
          : group.nearMisses;
        const displayedCount = displayedProducts.length;
        return (
          <section
            key={group.id}
            data-testid="product-results-group"
            className="rounded-2xl border border-line bg-surface p-3 shadow-sm sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                {group.label}
              </h2>
              {displayedCount > 0 ? (
                <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                  {displayedCount} {displayedCount === 1 ? "result" : "results"}
                </span>
              ) : null}
            </div>

            {hasExactMatches ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {displayedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={handleSelect}
                  />
                ))}
              </div>
            ) : (
              <div>
                <p className="mb-3 rounded-lg bg-surface-muted px-3 py-2 text-sm text-muted">
                  No exact matches.{" "}
                  <span className="text-foreground/80">Closest catalog items:</span>
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {displayedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={handleSelect}
                    />
                  ))}
                </div>
              </div>
            )}
            <DebugPanel meta={group.retrievalMeta} />
          </section>
        );
      })}
    </div>
  );
}
