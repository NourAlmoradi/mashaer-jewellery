import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { facebookUrl, instagramUrl } from "@/lib/utils";

type SavedStore = { store?: { instagram?: string; facebook?: string } };

/**
 * The brand's social profiles from Admin → Settings, for the Organization `sameAs`.
 * Cached: after an hour the next visit refreshes the list, and later visits see it.
 */
export const brandProfileUrls = unstable_cache(
  async (): Promise<string[]> => {
    const { data, error } = await createPublicClient()
      .from("admin_settings")
      .select("data")
      .eq("id", 1)
      // Every page waits for this read, and supabase-js alone retries for 7 seconds or more.
      .abortSignal(AbortSignal.timeout(2000))
      .maybeSingle();
    // Thrown, not returned empty, so a failed read is never cached.
    if (error) throw error;
    const store = (data?.data as SavedStore | null)?.store;
    return [instagramUrl(store?.instagram), facebookUrl(store?.facebook)].filter(
      (url): url is string => url !== null,
    );
  },
  ["brand-profile-urls"],
  { revalidate: 3600 },
);
