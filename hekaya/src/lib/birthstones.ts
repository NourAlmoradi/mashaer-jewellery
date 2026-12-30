import { birthstoneMonths } from "@/lib/i18n";
import type { Bilingual, Collection, Product } from "@/types";

/** What the admin sets for the months besides their collections, saved in `admin_settings`. */
export type BirthstoneSettings = {
  /** Slugs of the months visitors do not see. */
  hidden: string[];
  /** Homepage sentence by month slug. */
  stories: Record<string, Bilingual>;
};

/** The admin's months as the server read them for the page's HTML. */
export type MonthSetup = { settings: BirthstoneSettings; collections: Collection[] };

const palette = [
  ["#ed5452", "#2a0509", "#3c1014", "183,46,51", 79],
  ["#dbaaff", "#1e0a26", "#2e183c", "170,78,220", 20],
  ["#97f0ff", "#031f30", "#0b3039", "20,160,200", 19],
  ["#b9d7ff", "#050f26", "#11233b", "93,149,212", 20],
  ["#64edbf", "#021f18", "#0b3026", "31,152,99", 73],
  ["#f4dfbf", "#291f24", "#3b3033", "230,200,165", 16],
  ["#ff6b84", "#290310", "#430c20", "196,23,57", 78],
  ["#cad876", "#1d270c", "#34371d", "154,180,67", 79],
  ["#83adff", "#040e25", "#101939", "46,72,220", 15],
  ["#fcb8d2", "#300b1a", "#552739", "246,115,170", 77],
  ["#ffd490", "#331905", "#482513", "237,154,64", 12],
  ["#60f1ee", "#001f24", "#043e44", "22,185,183", 78],
] as const;

export const birthstones = birthstoneMonths.map((copy, index) => {
  const [accent, tone, velvet, rgb, focus] = palette[index];
  const number = String(index + 1).padStart(2, "0");
  return {
    ...copy, number, index, accent, tone, velvet, rgb, focus,
    slug: `birthstone-${number}`,
    cover: `/birthstones/cover-${number}.webp`,
    gem: `/birthstones/gem-${number}.webp`,
  };
});

export const isBirthstone = (collection: Collection) =>
  birthstones.some((stone) => stone.slug === collection.slug);

/** The admin's text; a language left blank keeps the original. */
const written = (text: Bilingual | undefined, original: Bilingual): Bilingual => ({
  ar: text?.ar.trim() || original.ar,
  en: text?.en.trim() || original.en,
});

/** All twelve months as the admin has set them. Visitors get theirs from `useMonths`. */
export function monthEditions(collections: Collection[], products: Product[], settings: BirthstoneSettings) {
  const active = new Map(collections.filter((c) => c.isActive).map((c) => [c.slug, c]));
  const stocked = new Set(products.filter((p) => p.isActive).map((p) => p.collection));
  return birthstones.map((stone) => {
    const collection = active.get(stone.slug);
    return {
      ...stone,
      visible: !settings.hidden.includes(stone.slug),
      name: collection?.name ?? stone.name,
      description: written(collection?.description, stone.description),
      story: written(settings.stories[stone.slug], stone.story),
      cover: collection?.image || stone.cover,
      // Set only when it leads to pieces.
      href: collection && stocked.has(collection.id)
        ? `/products?collection=${encodeURIComponent(collection.id)}`
        : undefined,
    };
  });
}

export type MonthEdition = ReturnType<typeof monthEditions>[number];
