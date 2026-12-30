"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { offerTokenOf, type Offer } from "@/lib/offers";
import type { CartItem, QrChoice } from "@/types";

type CartState = {
  items: CartItem[];
  isOpen: boolean;
  qrChoice: QrChoice;
  setOpen: (open: boolean) => void;
  setQrChoice: (c: QrChoice) => void;
  addItem: (item: CartItem) => void;
  removeItem: (productId: string, variationId?: string) => void;
  updateQty: (productId: string, qty: number, variationId?: string) => void;
  clear: () => void;
  /** Sync persisted line prices to the catalog. Returns how many changed. */
  reconcilePrices: (priceOf: (productId: string) => number | undefined) => number;
  /** Sync private offers to what they are now. Returns how many changed. */
  updateOffers: (offerOf: (productId: string) => Offer | null | undefined) => number;
  /** Drop lines whose product is no longer for sale. Returns the removed lines. */
  removeUnavailable: (isAvailable: (productId: string) => boolean) => CartItem[];
};

const keyOf = (id: string, v?: string) => `${id}__${v ?? ""}`;

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      qrChoice: "per_order",
      setOpen: (isOpen) => set({ isOpen }),
      setQrChoice: (qrChoice) => set({ qrChoice }),
      addItem: (item) =>
        set((state) => {
          const idx = state.items.findIndex(
            (i) =>
              keyOf(i.productId, i.variationId) ===
              keyOf(item.productId, item.variationId),
          );
          if (idx >= 0) {
            const copy = [...state.items];
            // An offer is one piece: adding it again only refreshes its line.
            copy[idx] = offerTokenOf(item.productId) ? item : { ...copy[idx], qty: copy[idx].qty + item.qty };
            return { items: copy };
          }
          return { items: [...state.items, item] };
        }),
      removeItem: (productId, variationId) =>
        set((state) => ({
          items: state.items.filter(
            (i) =>
              keyOf(i.productId, i.variationId) !==
              keyOf(productId, variationId),
          ),
        })),
      updateQty: (productId, qty, variationId) =>
        set((state) => ({
          items: state.items.map((i) =>
            keyOf(i.productId, i.variationId) === keyOf(productId, variationId)
              ? { ...i, qty: Math.max(1, qty) }
              : i,
          ),
        })),
      // The QR choice belongs to one order, so the next one starts with QR again.
      clear: () => set({ items: [], qrChoice: "per_order" }),
      reconcilePrices: (priceOf) => {
        let changed = 0;
        const items = get().items.map((i) => {
          const live = priceOf(i.productId);
          if (live !== undefined && live !== i.price) {
            changed++;
            return { ...i, price: live };
          }
          return i;
        });
        if (changed > 0) set({ items });
        return changed;
      },
      updateOffers: (offerOf) => {
        let changed = 0;
        const items = get().items.map((i) => {
          const offer = offerOf(i.productId);
          if (!offer) return i;
          const { price, image, details } = offer;
          if (i.price === price && i.image === image && (i.details ?? "") === details) return i;
          changed++;
          return { ...i, price, image, details };
        });
        if (changed > 0) set({ items });
        return changed;
      },
      removeUnavailable: (isAvailable) => {
        const removed = get().items.filter((i) => !isAvailable(i.productId));
        if (removed.length > 0) set({ items: get().items.filter((i) => isAvailable(i.productId)) });
        return removed;
      },
    }),
    {
      name: "mashaer-cart",
      version: 1,
      // Contents only — `isOpen` is transient, or the drawer reopens itself on
      // the next visit.
      partialize: (s) => ({ items: s.items, qrChoice: s.qrChoice }),
      migrate: (persisted) => {
        const prev = persisted as Partial<CartState> | null;
        return {
          items: prev?.items ?? [],
          qrChoice: prev?.qrChoice ?? "per_order",
        };
      },
    },
  ),
);

/** Derived selectors — subscribe to `items` alone to limit re-renders. */
export const useCartCount = () =>
  useCartStore((s) => s.items.reduce((sum, i) => sum + i.qty, 0));

export const useCartSubtotal = () =>
  useCartStore((s) => s.items.reduce((sum, i) => sum + i.price * i.qty, 0));
