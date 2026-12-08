"use client";

import { create } from "zustand";
import { createClient } from "@/lib/supabase/client";
import {
  fetchAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  type Address,
  type AddressInput,
} from "@/lib/supabase/addresses";
import { HOURLY, registerFreshness } from "@/lib/freshness";

type AddressesState = {
  addresses: Address[];
  loaded: boolean;
  /** Guards against overlapping loads (e.g. page effect + auth listener). */
  loading: boolean;
  /** The first read failed, so `addresses` is unknown rather than empty. */
  failed: boolean;
  /** When the address book was last read successfully. */
  loadedAt: number | null;
  /** Pull the signed-in user's address book from Supabase. */
  load: () => Promise<void>;
  /** Add a new address (requires sign-in). */
  add: (input: AddressInput) => Promise<void>;
  /** Update an address by id. */
  edit: (id: string, input: AddressInput) => Promise<void>;
  /** Remove an address by id. */
  remove: (id: string) => Promise<void>;
  clear: () => void;
};

export const useAddressesStore = create<AddressesState>()((set, get) => ({
  addresses: [],
  loaded: false,
  loading: false,
  failed: false,
  loadedAt: null,
  load: async () => {
    // Skip if a load is already in flight so two callers don't both fetch.
    if (get().loading) return;
    set({ loading: true });
    try {
      const supabase = createClient();
      // getSession() reads the cached session locally (no network round-trip),
      // unlike getUser() which revalidates with the auth server every call.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        set({ addresses: [], loaded: true, failed: false, loadedAt: Date.now() });
        return;
      }
      const addresses = await fetchAddresses(supabase);
      set({ addresses, loaded: true, failed: false, loadedAt: Date.now() });
    } catch {
      // Addresses already on screen stay; `loaded` stays as it was, so the
      // mount effect does not loop.
      set({ failed: !get().loaded });
    } finally {
      set({ loading: false });
    }
  },
  add: async (input) => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await createAddress(supabase, session.user.id, input);
    await get().load();
  },
  edit: async (id, input) => {
    await updateAddress(createClient(), id, input);
    await get().load();
  },
  remove: async (id) => {
    // Drop it only after the delete lands, so a failed delete stays on screen.
    await deleteAddress(createClient(), id);
    set((s) => ({ addresses: s.addresses.filter((a) => a.id !== id) }));
  },
  clear: () => set({ addresses: [], loaded: false, failed: false, loadedAt: null }),
}));

// A change of user reloads the page (userSwitch.ts), so the store never outlives its user.
if (typeof window !== "undefined") {
  // `load` skips the network for a visitor.
  registerFreshness(
    {
      key: "addresses",
      loadedAt: () => useAddressesStore.getState().loadedAt,
      failed: () => useAddressesStore.getState().failed,
      refresh: () => useAddressesStore.getState().load(),
    },
    HOURLY,
  );
}
