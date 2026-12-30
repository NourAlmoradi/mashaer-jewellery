import { unstable_cache } from "next/cache";
import { birthstones, type BirthstoneSettings, type MonthSetup } from "@/lib/birthstones";
import { mapCollection, type CollectionRow } from "@/lib/supabase/catalog";
import { createPublicClient } from "@/lib/supabase/public";

type SavedMonths = { birthstones?: Partial<BirthstoneSettings> };

/** Names the cached copy, so a save in the admin can drop it. */
export const MONTHS_TAG = "month-setup";

const ORIGINAL: MonthSetup = { settings: { hidden: [], stories: {} }, collections: [] };

const readSetup = unstable_cache(
  async (): Promise<MonthSetup> => {
    const supabase = createPublicClient();
    // The page waits for this read, and supabase-js alone retries for 7 seconds or more.
    const signal = AbortSignal.timeout(2000);
    const [row, linked] = await Promise.all([
      supabase.from("admin_settings").select("data").eq("id", 1).abortSignal(signal).maybeSingle(),
      supabase
        .from("collections")
        .select("*")
        .in("slug", birthstones.map((stone) => stone.slug))
        .abortSignal(signal),
    ]);
    // Thrown, so a failed read is never cached.
    const error = row.error ?? linked.error;
    if (error) throw error;
    return {
      settings: { ...ORIGINAL.settings, ...(row.data?.data as SavedMonths | null)?.birthstones },
      collections: (linked.data as unknown as CollectionRow[]).map(mapCollection),
    };
  },
  ["month-setup"],
  { revalidate: 60, tags: [MONTHS_TAG] },
);

/**
 * The birth months for the page's HTML, so nobody first sees a hidden month or a replaced photo.
 * A cached copy: the browser then reads the live values. A failed read gives the original months.
 */
export const monthSetup = (): Promise<MonthSetup> => readSetup().catch(() => ORIGINAL);
