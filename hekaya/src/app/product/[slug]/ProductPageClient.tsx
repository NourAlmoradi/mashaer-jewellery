"use client";

import { use } from "react";
import { notFound } from "next/navigation";
import { useProductBySlug, useCatalogState } from "@/lib/useProducts";
import { useCatalogStore } from "@/stores/catalog.store";
import { ProductDetail } from "@/components/products/ProductDetail";
import { LoadFailed } from "@/components/ui/LoadFailed";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import type { Product } from "@/types";

export default function ProductPageClient({
  params,
  initialProduct,
}: {
  params: Promise<{ slug: string }>;
  initialProduct: Product | null;
}) {
  const { slug } = use(params);
  const state = useCatalogState();
  const refresh = useCatalogStore((s) => s.refresh);
  const fromStore = useProductBySlug(slug);
  // Render the server-fetched product immediately (no spinner) and prefer the
  // store copy once the catalog hydrates, so edits/related products stay fresh.
  const product = fromStore ?? initialProduct;

  if (!product) {
    // Only decide "missing" once the catalog has loaded, otherwise a valid
    // product with no server copy would briefly 404 on first render.
    if (state === "loading") {
      return (
        <SkeletonGroup className="container-h grid gap-10 py-10 lg:grid-cols-2 lg:py-14">
          <Skeleton className="aspect-square rounded-2xl" />
          <div className="space-y-4 pt-4">
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="mt-8 h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="mt-8 h-12 w-full rounded-full" />
          </div>
        </SkeletonGroup>
      );
    }
    if (state === "failed") {
      return (
        <div className="container-h py-20">
          <LoadFailed onRetry={refresh} />
        </div>
      );
    }
    notFound();
  }
  return <ProductDetail product={product} />;
}
