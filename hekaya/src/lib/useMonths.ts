"use client";

import { useMemo } from "react";
import { monthEditions, type MonthSetup } from "@/lib/birthstones";
import { useCollections } from "@/lib/useCollections";
import { useCatalogState, useProducts } from "@/lib/useProducts";
import { useAdminSettings } from "@/stores/adminSettings.store";

/** The birth months visitors see, in calendar order: the server's `setup` until the live values are read. */
export function useMonths(setup: MonthSetup) {
  const products = useProducts();
  const live = useCollections();
  const collections = useCatalogState() === "ready" ? live : setup.collections;
  const saved = useAdminSettings((s) => s.birthstones);
  const settings = useAdminSettings((s) => s.loaded) ? saved : setup.settings;
  return useMemo(
    () => monthEditions(collections, products, settings).filter((month) => month.visible),
    [collections, products, settings],
  );
}
