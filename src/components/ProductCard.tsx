"use client";

import { useState } from "react";
import { AVAILABILITY } from "@/lib/constants";
import type { ProductCardViewModel } from "@/lib/types";

export function ProductCard({
  product,
  onSelect,
}: {
  product: ProductCardViewModel;
  onSelect: (p: ProductCardViewModel) => void;
}) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const discountPercentage =
    product.discountPercentage && product.discountPercentage > 0
      ? product.discountPercentage
      : null;
  const estimatedOriginalPrice = discountPercentage
    ? product.price / (1 - discountPercentage / 100)
    : null;

  const isOutOfStock = product.availabilityStatus === AVAILABILITY.OUT_OF_STOCK;
  const lowStockStatus =
    product.availabilityStatus &&
    product.availabilityStatus !== AVAILABILITY.IN_STOCK &&
    !isOutOfStock;

  const shouldShowProductImage = product.thumbnail && !imageFailed;

  return (
    <article
      data-testid="product-card"
      className="group flex min-h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {shouldShowProductImage ? (
          <>
            {!imageLoaded ? (
              <div className="absolute inset-0 animate-pulse bg-line/60" />
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              data-testid="product-card-image"
              src={product.thumbnail}
              alt={product.title}
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageFailed(true)}
              className={`h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.03] ${
                imageLoaded ? "opacity-100" : "opacity-0"
              }`}
            />
          </>
        ) : (
          <div
            data-testid="product-card-image"
            className="flex h-full w-full items-center justify-center text-xs text-subtle"
          >
            No image
          </div>
        )}

        {discountPercentage ? (
          <span className="absolute left-2 top-2 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
            -{Math.round(discountPercentage)}%
          </span>
        ) : null}
        {isOutOfStock ? (
          <span className="absolute right-2 top-2 rounded-md bg-zinc-900/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
            Out of stock
          </span>
        ) : lowStockStatus ? (
          <span className="absolute right-2 top-2 rounded-md bg-amber-500/90 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {lowStockStatus}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-center gap-1.5">
          <span className="truncate rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
            {product.category}
          </span>
          {product.brand ? (
            <span className="truncate text-[11px] text-subtle">
              {product.brand}
            </span>
          ) : null}
        </div>

        <h3
          data-testid="product-card-title"
          className="line-clamp-2 text-sm font-semibold leading-snug text-foreground"
        >
          {product.title}
        </h3>

        <p className="line-clamp-2 text-xs leading-relaxed text-muted">
          {product.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex items-baseline gap-1.5">
            <span
              data-testid="product-card-price"
              className="text-base font-semibold text-foreground"
            >
              ${product.price.toFixed(2)}
            </span>
            {estimatedOriginalPrice ? (
              <span className="text-xs text-subtle line-through">
                ${estimatedOriginalPrice.toFixed(2)}
              </span>
            ) : null}
          </div>
          <span className="flex items-center gap-0.5 text-xs font-medium text-foreground/80">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="h-3.5 w-3.5 text-amber-400"
              fill="currentColor"
            >
              <path d="M10 1.8l2.47 5 5.53.8-4 3.9.94 5.5L10 14.4l-4.94 2.6.94-5.5-4-3.9 5.53-.8z" />
            </svg>
            {product.rating.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:border-accent hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Select
        </button>
      </div>
    </article>
  );
}
