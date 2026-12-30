"use client";

import { create } from "zustand";
import { createClient } from "@/lib/supabase/client";
import { HOURLY, registerFreshness, type FreshnessSource } from "@/lib/freshness";
import type { BirthstoneSettings } from "@/lib/birthstones";
import type { Bilingual } from "@/types";

export type AdminStoreInfo = {
  email: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  facebook: string;
  /** Physical showroom address, shown in the footer and on the contact page. */
  address: string;
};

export type AdminShipping = {
  dubai: number;
  abuDhabi: number;
  sharjah: number;
  ajman: number;
  ummAlQuwain: number;
  rasAlKhaimah: number;
  fujairah: number;
};

export type AdminSettingsState = {
  store: AdminStoreInfo;
  shipping: AdminShipping;
  birthstones: BirthstoneSettings;
  loaded: boolean;
  /** The first read failed: the values are the defaults, not the saved row. */
  failed: boolean;
  /** When the settings were last read successfully. */
  loadedAt: number | null;
  /** Read the row unless it is already loaded. */
  load: () => Promise<void>;
  /** Always read the row. */
  refresh: () => Promise<void>;
  /** Throws before writing while the saved row has not been read: it would save the defaults. */
  setStore: (s: Partial<AdminStoreInfo>) => Promise<void>;
  /** Throws before writing while the saved row has not been read: it would save the defaults. */
  setShipping: (sh: Partial<AdminShipping>) => Promise<void>;
  /** Throws before writing while the saved row has not been read: it would save the defaults. */
  setMonth: (slug: string, change: MonthChange) => Promise<void>;
};

/** What is left out stays as it is saved. */
export type MonthChange = { visible?: boolean; story?: Bilingual };

type SettingsData = Pick<AdminSettingsState, "store" | "shipping" | "birthstones">;

/**
 * Contact fields default to EMPTY, not to sample values.
 *
 * They used to default to "hello@mashaerjewellery.com" / "+971 50 000 0000",
 * which is why placeholder contact details reached customers: an unconfigured
 * shop rendered a plausible-looking but fake email and phone number. Every
 * consumer now hides the affordance when its value is blank, so a channel
 * appears only once the owner has actually set it in Admin → Settings.
 */
const defaults: SettingsData = {
  store: {
    email: "",
    phone: "",
    whatsapp: "",
    instagram: "",
    facebook: "",
    address: "",
  },
  shipping: {
    dubai: 0,
    abuDhabi: 15,
    sharjah: 10,
    ajman: 20,
    ummAlQuwain: 25,
    rasAlKhaimah: 25,
    fujairah: 25,
  },
  birthstones: { hidden: [], stories: {} },
};

/** Counts the start and the end of every write, so a read that overlaps one is known to be old. */
let writes = 0;

/** Saves `change` over the row as it is now, so a page left open cannot undo a newer value. */
async function persistSettings<T extends Partial<SettingsData>>(
  change: (row: Partial<SettingsData>) => T,
): Promise<T> {
  writes++;
  const supabase = createClient();
  const { data: row, error: readError } = await supabase
    .from("admin_settings")
    .select("data")
    .eq("id", 1)
    .single();
  if (readError) throw readError;
  const now = row.data as Partial<SettingsData>;
  const changes = change(now);
  const { error } = await supabase
    .from("admin_settings")
    .update({ data: { ...now, ...changes } })
    .eq("id", 1);
  if (error) throw error;
  writes++;
  return changes;
}

function changeMonth(saved: BirthstoneSettings, slug: string, { visible, story }: MonthChange): BirthstoneSettings {
  const others = saved.hidden.filter((item) => item !== slug);
  return {
    hidden: visible === undefined ? saved.hidden : visible ? others : [...others, slug],
    stories: story ? { ...saved.stories, [slug]: story } : saved.stories,
  };
}

export const useAdminSettings = create<AdminSettingsState>()((set, get) => ({
  ...defaults,
  loaded: false,
  failed: false,
  loadedAt: null,
  load: async () => {
    if (get().loaded) return;
    await get().refresh();
  },
  refresh: async () => {
    const before = writes;
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("admin_settings")
        .select("data")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      if (before !== writes) return;
      const saved = (data?.data ?? {}) as Partial<SettingsData>;
      set({
        store: { ...defaults.store, ...saved.store },
        shipping: { ...defaults.shipping, ...saved.shipping },
        birthstones: { ...defaults.birthstones, ...saved.birthstones },
        loaded: true,
        failed: false,
        loadedAt: Date.now(),
      });
    } catch {
      // Saved values already on screen stay. Otherwise the defaults are not the
      // shop's settings, so `loaded` stays false and nothing can be saved.
      if (!get().loaded) set({ failed: true });
    }
  },
  // Update optimistically, then await the DB write so the caller can surface a
  // real error (e.g. a rejected write) instead of a false "Saved". Roll back the
  // optimistic value on failure so the UI never keeps showing unsaved data.
  setStore: async (s) => {
    if (!get().loaded) throw new Error("Settings have not been read");
    const prev = get().store;
    const store = { ...prev, ...s };
    set({ store });
    try {
      await persistSettings(() => ({ store }));
    } catch (e) {
      set({ store: prev });
      throw e;
    }
  },
  setShipping: async (sh) => {
    if (!get().loaded) throw new Error("Settings have not been read");
    const prev = get().shipping;
    const shipping = { ...prev, ...sh };
    set({ shipping });
    try {
      await persistSettings(() => ({ shipping }));
    } catch (e) {
      set({ shipping: prev });
      throw e;
    }
  },
  setMonth: async (slug, change) => {
    if (!get().loaded) throw new Error("Settings have not been read");
    const prev = get().birthstones;
    set({ birthstones: changeMonth(prev, slug, change) });
    try {
      set(
        await persistSettings((row) => ({
          birthstones: changeMonth({ ...defaults.birthstones, ...row.birthstones }, slug, change),
        })),
      );
    } catch (e) {
      set({ birthstones: prev });
      throw e;
    }
  },
}));

export const settingsFreshness: FreshnessSource = {
  key: "settings",
  loadedAt: () => useAdminSettings.getState().loadedAt,
  failed: () => useAdminSettings.getState().failed,
  refresh: () => useAdminSettings.getState().refresh(),
};

// Public consumers (Footer, Contact, Checkout) read these values, so load the
// single settings row once as soon as the store is first used in the browser.
if (typeof window !== "undefined") {
  void useAdminSettings.getState().load();
  registerFreshness(settingsFreshness, HOURLY);
}
