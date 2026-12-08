"use client";

import { useEffect, useMemo } from "react";
import { useCatalogStore } from "@/stores/catalog.store";
import type { LoadState, Product } from "@/types";

/**
 * Returns the product list fetched from Supabase. Loads the catalog once on
 * mount; all admin writes go straight to the database.
 */
export function useProducts(): Product[] {
  const products = useCatalogStore((s) => s.products);
  const load = useCatalogStore((s) => s.load);

  useEffect(() => {
    load();
  }, [load]);

  return products;
}

/** Lookup helper that respects the merged store. */
export function useProductBySlug(slug: string): Product | undefined {
  const all = useProducts();
  return useMemo(() => all.find((p) => p.slug === slug), [all, slug]);
}

/** The catalogue's first read: still loading, read, or failed with nothing to show. */
export function useCatalogState(): LoadState {
  const loadedAt = useCatalogStore((s) => s.loadedAt);
  const status = useCatalogStore((s) => s.status);
  if (loadedAt !== null) return "ready";
  return status === "error" ? "failed" : "loading";
}
