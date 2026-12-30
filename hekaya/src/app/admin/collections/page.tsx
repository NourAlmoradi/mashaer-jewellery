"use client";

import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  X,
  Pencil,
  Trash2,
  Search,
  Layers,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Upload,
  Gem,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/useT";
import { catalogFreshness, useCatalogStore } from "@/stores/catalog.store";
import { settingsFreshness, useAdminSettings, type MonthChange } from "@/stores/adminSettings.store";
import { EVERY_RETURN, useFreshness } from "@/lib/freshness";
import { useCollections } from "@/lib/useCollections";
import {
  birthstones,
  isBirthstone,
  monthEditions,
  type MonthEdition,
} from "@/lib/birthstones";
import { useCatalogState, useProducts } from "@/lib/useProducts";
import { PlaceholderJewel } from "@/components/ui/PlaceholderJewel";
import { LoadFailed } from "@/components/ui/LoadFailed";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { BirthMonths } from "@/components/admin/BirthMonths";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { prepareImage, ImageError } from "@/lib/image";
import {
  uploadCollectionImage,
  deleteImagesByUrl,
} from "@/lib/supabase/storage";
import type { Bilingual, Collection } from "@/types";

const DEFAULT_TONE = "#e8dfcc";

type TabId = "collections" | "months";

/** The modal's draft. A birth month's homepage sentence is saved in the settings, not in its collection. */
type Draft = Collection & {
  story: Bilingual;
  /** The month's saved values when they were put in the form. Only what differs from them is saved. */
  opened: { visible: boolean; story: Bilingual };
};

const openedMonth = (month?: MonthEdition): Draft["opened"] => ({
  visible: month?.visible ?? true,
  story: month?.story ?? { ar: "", en: "" },
});

/** Drops the server's copy of the months, so the next visitor's page has what was just saved. */
const refreshMonthPages = () =>
  void fetch("/api/admin/months", { method: "POST", keepalive: true }).catch(() => {});

export default function AdminCollections() {
  const { t, tx, locale } = useT();
  const collections = useCollections({ includeInactive: true });
  const allProducts = useProducts();
  const state = useCatalogState();
  useFreshness(catalogFreshness, EVERY_RETURN, true);
  useFreshness(settingsFreshness, EVERY_RETURN, true);
  const birthstoneSettings = useAdminSettings((s) => s.birthstones);
  const settingsLoaded = useAdminSettings((s) => s.loaded);
  const settingsFailed = useAdminSettings((s) => s.failed);
  const refreshSettings = useAdminSettings((s) => s.refresh);
  const setMonth = useAdminSettings((s) => s.setMonth);
  const months = useMemo(
    () => monthEditions(collections, allProducts, birthstoneSettings),
    [collections, allProducts, birthstoneSettings],
  );
  const regular = useMemo(() => collections.filter((c) => !isBirthstone(c)), [collections]);
  const monthsReady = state === "ready" && settingsLoaded;
  const [tab, setTab] = useState<TabId>("collections");
  const saveCollection = useCatalogStore((s) => s.saveCollection);
  const reorderCollections = useCatalogStore((s) => s.reorderCollections);
  const deleteCollectionCascade = useCatalogStore(
    (s) => s.deleteCollectionCascade,
  );
  // Which collection the confirm dialog is asking about (null = closed).
  const [pendingDelete, setPendingDelete] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmMigrate, setConfirmMigrate] = useState(false);

  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingMonth, setSavingMonth] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The image saved when the modal opened — used to avoid orphaning storage
  // objects when the admin replaces/removes an image or cancels the modal.
  const [origImage, setOrigImage] = useState<string | undefined>(undefined);
  const [imgBusy, setImgBusy] = useState(false);
  // Changes when the form closes: an upload that ends after that must not reach the next collection.
  const form = useRef(0);
  const [migrating, setMigrating] = useState(false);
  // Blocks the arrows while a reorder is in flight: a second click would
  // compute its swap from the pre-refresh list and undo the first.
  const [reordering, setReordering] = useState(false);

  // `useCollections` already returns the list ordered by sortOrder.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return regular;
    return regular.filter(
      (c) =>
        c.name.en.toLowerCase().includes(q) ||
        c.name.ar.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q),
    );
  }, [regular, query]);

  const productCount = (id: string) =>
    allProducts.filter((p) => p.collection === id).length;

  const openNew = (month?: MonthEdition) => {
    const opened = openedMonth(month);
    setEditing({
      id: "",
      slug: month?.slug,
      name: month?.name ?? { ar: "", en: "" },
      description: month?.description ?? { ar: "", en: "" },
      story: opened.story,
      opened,
      tone: DEFAULT_TONE,
      isActive: opened.visible,
      // One past the highest position in use — `collections.length` collides
      // with an existing row after a delete.
      sortOrder: collections.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1,
      createdAt: new Date().toISOString(),
    });
    setOrigImage(undefined);
    setOpen(true);
  };

  const openEdit = (c: Collection) => {
    const month = months.find((m) => m.slug === c.slug);
    const opened = openedMonth(month);
    setEditing({
      ...c,
      isActive: month?.visible ?? c.isActive,
      story: opened.story,
      opened,
    });
    setOrigImage(c.image);
    setOpen(true);
  };

  /** A month gets its collection the first time it is saved. */
  const openMonth = (month: MonthEdition) => {
    const linked = collections.find((c) => c.slug === month.slug);
    if (linked) openEdit(linked);
    else openNew(month);
  };

  const isExisting = editing
    ? collections.some((c) => c.id === editing.id)
    : false;
  /** The birth month the modal's collection belongs to, if any. */
  const editingMonth = months.find((m) => m.slug === editing?.slug);
  /** What customers read where the month's own text is left blank. */
  const originalMonth = birthstones.find((stone) => stone.slug === editing?.slug);
  const descriptionLabel = editingMonth
    ? t("birthstone_card_line")
    : locale === "ar"
      ? "الوصف"
      : "Description";
  const photoShape = editingMonth ? "aspect-[1838/856]" : "aspect-[16/9]";

  function assignMonth(slug: string) {
    if (!editing) return;
    const original = collections.find((c) => c.id === editing.id);
    const previous = birthstones.find((stone) => stone.slug === editing.slug);
    const next = birthstones.find((stone) => stone.slug === slug);
    const field = (key: "name" | "description", lang: "ar" | "en") => {
      const value = editing[key][lang];
      if (value.trim() && value !== previous?.[key][lang]) return value;
      return next?.[key][lang] ?? original?.[key][lang] ?? "";
    };
    const month = months.find((m) => m.slug === slug);
    const opened = openedMonth(month);
    const story = (lang: "ar" | "en") => {
      const value = editing.story[lang];
      return value.trim() && value !== editing.opened.story[lang] ? value : opened.story[lang];
    };
    setEditing({
      ...editing,
      slug: next?.slug ?? (original && !isBirthstone(original) ? original.slug : undefined),
      name: { ar: field("name", "ar"), en: field("name", "en") },
      description: { ar: field("description", "ar"), en: field("description", "en") },
      story: { ar: story("ar"), en: story("en") },
      opened,
      isActive: month?.visible ?? original?.isActive ?? true,
    });
  }

  // Validate + downscale, upload to Storage, store the public URL (not base64).
  const onPickImage = async (file: File | undefined) => {
    if (!file || !editing) return;
    const opened = form.current;
    setImgBusy(true);
    try {
      const blob = await prepareImage(file, { maxDim: 1600, quality: 0.9 });
      const url = await uploadCollectionImage(createClient(), blob);
      if (form.current !== opened) {
        void deleteImagesByUrl(createClient(), [url]).catch(() => {});
        return;
      }
      // If we're replacing an unsaved upload, delete the previous one.
      const prev = editing.image;
      if (prev && prev !== origImage) {
        void deleteImagesByUrl(createClient(), [prev]).catch(() => {});
      }
      setEditing((cur) => (cur ? { ...cur, image: url } : cur));
    } catch (e) {
      if (e instanceof ImageError && e.code === "not-image") {
        toast.error(
          locale === "ar" ? "الملف ليس صورة" : "That file isn't an image",
        );
      } else if (e instanceof ImageError && e.code === "too-large") {
        toast.error(
          locale === "ar"
            ? "الصورة كبيرة جدًا (الحد 12 ميغابايت)"
            : "Image too large (12 MB max)",
        );
      } else {
        toast.error(
          locale === "ar" ? "تعذّر رفع الصورة" : "Could not upload image",
        );
      }
    } finally {
      if (form.current === opened) setImgBusy(false);
    }
  };

  const clearImage = () => {
    if (!editing) return;
    const prev = editing.image;
    if (prev && prev !== origImage) {
      void deleteImagesByUrl(createClient(), [prev]).catch(() => {});
    }
    setEditing({ ...editing, image: undefined });
  };

  // Cancel the modal, deleting any freshly-uploaded (unsaved) image so it isn't
  // orphaned in Storage (the product-images bucket has no sweep).
  const closeModal = () => {
    // The save in flight is about to use that image.
    if (saving) return;
    if (editing?.image && editing.image !== origImage) {
      void deleteImagesByUrl(createClient(), [editing.image]).catch(() => {});
    }
    hideForm();
  };

  const hideForm = () => {
    form.current++;
    setImgBusy(false);
    setOpen(false);
    setEditing(null);
  };

  /** Writes only what the admin changed, so a month saved for its photo leaves the settings alone. */
  const saveMonth = async (slug: string, { isActive, story, opened }: Draft) => {
    const change: MonthChange = {};
    if (isActive !== opened.visible) change.visible = isActive;
    if (story.ar !== opened.story.ar || story.en !== opened.story.en) change.story = story;
    if (Object.keys(change).length === 0) return;
    await setMonth(slug, change);
    // The form stays open if the collection then fails to save: the next try compares with what is saved now.
    setEditing((draft) => draft && { ...draft, opened: { visible: isActive, story } });
  };

  const toggleMonth = async (month: MonthEdition) => {
    setSavingMonth(true);
    try {
      await setMonth(month.slug, { visible: !month.visible });
      refreshMonthPages();
    } catch {
      toast.error(locale === "ar" ? "تعذّر التحديث" : "Could not update");
    } finally {
      setSavingMonth(false);
    }
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.name.ar || !editing.name.en) {
      toast.error(locale === "ar" ? "أكمل الاسم" : "Name is required");
      return;
    }
    setSaving(true);
    try {
      if (editingMonth) await saveMonth(editingMonth.slug, editing);
      // A month is hidden through the settings alone: its collection stays active, ready for when it is shown again.
      await saveCollection(editingMonth ? { ...editing, isActive: true } : editing, !isExisting);
    } catch {
      toast.error(locale === "ar" ? "تعذّر الحفظ" : "Could not save");
      return;
    } finally {
      setSaving(false);
    }
    // A replaced saved image is now unreferenced — remove it from Storage.
    if (origImage && origImage !== editing.image) {
      void deleteImagesByUrl(createClient(), [origImage]).catch(() => {});
    }
    refreshMonthPages();
    hideForm();
    // Picking or clearing the birth month moves the collection to the other tab.
    setTab(editingMonth ? "months" : "collections");
    toast.success(locale === "ar" ? "تم الحفظ" : "Saved");
  };

  // One-time migration: move any legacy base64 collection images to Storage.
  const base64Count = collections.filter((c) =>
    c.image?.startsWith("data:"),
  ).length;

  const migrateBase64Images = async () => {
    const targets = collections.filter((c) => c.image?.startsWith("data:"));
    if (targets.length === 0) return;
    setMigrating(true);
    const supabase = createClient();
    let ok = 0;
    for (const c of targets) {
      try {
        const raw = await (await fetch(c.image!)).blob();
        const file = new File([raw], "collection", {
          type: raw.type || "image/jpeg",
        });
        const blob = await prepareImage(file, { maxDim: 1600, quality: 0.9 });
        const url = await uploadCollectionImage(supabase, blob);
        await saveCollection({ ...c, image: url }, false);
        ok++;
      } catch {
        // Skip this row; keep migrating the rest.
      }
    }
    setMigrating(false);
    setConfirmMigrate(false);
    toast.success(
      locale === "ar" ? `تم ترحيل ${ok} صورة` : `Migrated ${ok} image(s)`,
    );
  };

  /** How many products would go with this collection. */
  const linkedCount = (c: Collection) =>
    allProducts.filter((p) => p.collection === c.id).length;

  // One transactional RPC, so the collection can't be left half-emptied.
  const confirmRemove = async () => {
    const c = pendingDelete;
    if (!c) return;
    setDeleting(true);
    try {
      const count = await deleteCollectionCascade(c.id);
      refreshMonthPages();
      toast.success(
        count > 0
          ? locale === "ar"
            ? `تم حذف المجموعة و‏${count} منتج`
            : `Deleted collection and ${count} product${count > 1 ? "s" : ""}`
          : locale === "ar"
            ? "تم الحذف"
            : "Deleted",
      );
      setPendingDelete(null);
    } catch {
      toast.error(locale === "ar" ? "تعذّر الحذف" : "Could not delete");
    } finally {
      setDeleting(false);
    }
  };

  // Move a collection one slot up or down. `reorderCollections` renumbers the
  // whole array 0..n-1, which also collapses any duplicate sortOrder values.
  const move = async (id: string, dir: -1 | 1) => {
    const i = regular.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= regular.length) return;
    const next = [...regular];
    [next[i], next[j]] = [next[j], next[i]];
    setReordering(true);
    try {
      await reorderCollections(next.map((c) => c.id));
    } catch {
      toast.error(locale === "ar" ? "تعذّر التحديث" : "Could not update");
    } finally {
      setReordering(false);
    }
  };

  const toggleActive = async (c: Collection) => {
    try {
      await saveCollection({ ...c, isActive: !c.isActive }, false);
    } catch {
      toast.error(locale === "ar" ? "تعذّر التحديث" : "Could not update");
    }
  };

  const tabs: {
    id: TabId;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "collections", label: locale === "ar" ? "المجموعات" : "Collections", Icon: Layers },
    { id: "months", label: t("birthstone_admin_tab"), Icon: Gem },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-white sm:text-4xl">
            {locale === "ar" ? "المجموعات" : "Collections"}
          </h1>
          <p className="mt-1 min-h-5 text-sm text-white/50">
            {tab === "collections"
              ? state === "ready" &&
                `${regular.length} ${locale === "ar" ? "مجموعة" : "collections"}`
              : monthsReady &&
                `${months.filter((m) => m.visible).length} ${locale === "ar" ? "من" : "of"} ${months.length} ${t("birthstone_shown")}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {base64Count > 0 && (
            <button
              onClick={() => setConfirmMigrate(true)}
              disabled={migrating}
              className="inline-flex items-center gap-2 rounded-md border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-60"
              title={
                locale === "ar"
                  ? "نقل صور المجموعات القديمة (base64) إلى التخزين"
                  : "Move legacy base64 collection images to Storage"
              }
            >
              <Upload className="h-4 w-4" />
              {migrating
                ? locale === "ar"
                  ? "جارٍ الترحيل…"
                  : "Migrating…"
                : locale === "ar"
                  ? `ترحيل الصور (${base64Count})`
                  : `Migrate images (${base64Count})`}
            </button>
          )}
          {tab === "collections" && (
            <button
              onClick={() => openNew()}
              className="inline-flex items-center gap-2 rounded-md bg-[#c9a96e] px-5 py-2.5 text-sm font-semibold text-[#1a1a1a] shadow-[0_4px_14px_rgba(201,169,110,0.25)] transition hover:bg-[#b8944d]"
            >
              <Plus className="h-4 w-4" />
              {locale === "ar" ? "إضافة مجموعة" : "Add Collection"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-1 border-b border-white/10">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition",
              tab === id
                ? "border-[#c9a96e] text-[#c9a96e]"
                : "border-transparent text-white/50 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "months" && settingsFailed && (
        <LoadFailed dark className="mt-6" onRetry={refreshSettings} body={t("settings_load_failed")} />
      )}
      {tab === "months" && !settingsFailed && state !== "failed" && !monthsReady && (
        <SkeletonGroup dark className="mt-6 grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </SkeletonGroup>
      )}
      {tab === "months" && monthsReady && (
        <BirthMonths
          months={months}
          collections={collections}
          products={allProducts}
          busy={savingMonth}
          onToggle={toggleMonth}
          onEdit={openMonth}
          onDelete={setPendingDelete}
        />
      )}

      <div className={cn("mt-6 max-w-md", tab !== "collections" && "hidden")}>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locale === "ar" ? "ابحث..." : "Search collections..."}
            className="w-full rounded-md border border-white/10 bg-[#141414] py-3 ps-10 pe-3 text-sm text-white placeholder:text-white/40 focus:border-[#c9a96e]/40 focus:outline-none"
          />
        </div>
      </div>

      <div
        className={cn(
          "mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
          tab !== "collections" && "hidden",
        )}
      >
        {filtered.map((c, i) => {
          const count = productCount(c.id);
          return (
            <div
              key={c.id}
              className={cn(
                "group relative overflow-hidden rounded-xl border bg-[#141414] transition",
                c.isActive
                  ? "border-white/10 hover:border-white/20"
                  : "border-white/5 opacity-60",
              )}
            >
              <div className="relative aspect-[16/9] overflow-hidden">
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.image}
                    alt={locale === "ar" ? c.name.ar : c.name.en}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <PlaceholderJewel kind="gem" tone={c.tone} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                <div className="absolute end-2 top-2 flex gap-1">
                  <button
                    onClick={() => toggleActive(c)}
                    className="grid h-8 w-8 place-items-center rounded-md bg-black/60 text-white/80 backdrop-blur transition hover:bg-black/80"
                    title={c.isActive ? "Deactivate" : "Activate"}
                  >
                    {c.isActive ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="absolute start-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur">
                  <Layers className="h-3 w-3" />
                  {count} {locale === "ar" ? "منتج" : "products"}
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold text-white">
                      {locale === "ar" ? c.name.ar : c.name.en}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-white/40">
                      /{c.id}
                    </p>
                  </div>
                  <span
                    className="inline-block h-5 w-5 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10"
                    style={{ background: c.tone }}
                  >
                    {c.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-white/50">
                  {locale === "ar" ? c.description.ar : c.description.en}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-md ring-1 ring-white/10">
                    <button
                      onClick={() => move(c.id, -1)}
                      disabled={i === 0 || reordering || query.trim() !== ""}
                      title={
                        query.trim() !== ""
                          ? locale === "ar"
                            ? "امسح البحث لإعادة الترتيب"
                            : "Clear search to reorder"
                          : undefined
                      }
                      className="grid h-8 w-8 place-items-center text-white/70 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => move(c.id, 1)}
                      disabled={
                        i === filtered.length - 1 ||
                        reordering ||
                        query.trim() !== ""
                      }
                      title={
                        query.trim() !== ""
                          ? locale === "ar"
                            ? "امسح البحث لإعادة الترتيب"
                            : "Clear search to reorder"
                          : undefined
                      }
                      className="grid h-8 w-8 place-items-center text-white/70 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="inline-flex gap-1">
                    <button
                      onClick={() => openEdit(c)}
                      className="grid h-8 w-8 place-items-center rounded-md text-white/80 ring-1 ring-white/10 transition hover:bg-white/[0.06]"
                      aria-label={t("edit")}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setPendingDelete(c)}
                      className="grid h-8 w-8 place-items-center rounded-md text-rose-400 ring-1 ring-rose-400/20 transition hover:bg-rose-500/10"
                      aria-label={t("delete")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {state === "loading" &&
          Array.from({ length: 3 }, (_, i) => (
            <div
              key={i}
              aria-hidden
              data-skeleton
              className="sk-delayed sk-dark overflow-hidden rounded-xl border border-white/10 bg-[#141414]"
            >
              <Skeleton className="aspect-[16/9] rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="mt-4 h-8 w-1/3" />
              </div>
            </div>
          ))}

        {state === "ready" && filtered.length === 0 && (
          <div className="col-span-full rounded-xl border border-white/5 bg-[#141414] p-10 text-center text-sm text-white/40">
            {locale === "ar"
              ? "لا توجد نتائج."
              : "No collections match your search."}
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {open && editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4"
            onClick={closeModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-white/10 bg-[#141414] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/5 px-6 py-5">
                <h3 className="font-display text-2xl font-semibold">
                  {editingMonth
                    ? `${t("birthstone_edit")} ${tx(editingMonth.month)}`
                    : isExisting
                      ? locale === "ar"
                        ? "تعديل المجموعة"
                        : "Edit Collection"
                      : locale === "ar"
                        ? "إضافة مجموعة"
                        : "Add Collection"}
                </h3>
                <button
                  onClick={closeModal}
                  className="grid h-8 w-8 place-items-center rounded-md text-white/70 hover:bg-white/[0.06]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="birth-month" className="mb-1.5 block text-xs font-semibold text-white/70">
                    {t("birthstone_assignment")}
                  </label>
                  <select
                    id="birth-month"
                    value={isBirthstone(editing) ? editing.slug : ""}
                    onChange={(event) => assignMonth(event.target.value)}
                    className="w-full rounded-md border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm text-white"
                  >
                    <option value="">{t("birthstone_regular")}</option>
                    {birthstones.map((stone) => (
                      <option
                        key={stone.slug}
                        value={stone.slug}
                        disabled={collections.some((c) => c.id !== editing.id && c.slug === stone.slug)}
                      >
                        {stone.number} · {stone.month[locale]} — {stone.name[locale]}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  label={locale === "ar" ? "الاسم (عربي)" : "Name (AR)"}
                  value={editing.name.ar}
                  onChange={(v) =>
                    setEditing({
                      ...editing,
                      name: { ...editing.name, ar: v },
                    })
                  }
                />
                <Field
                  label={locale === "ar" ? "الاسم (إنجليزي)" : "Name (EN)"}
                  value={editing.name.en}
                  onChange={(v) =>
                    setEditing({
                      ...editing,
                      name: { ...editing.name, en: v },
                    })
                  }
                />

                <Area
                  label={`${descriptionLabel} ${locale === "ar" ? "(عربي)" : "(AR)"}`}
                  value={editing.description.ar}
                  placeholder={originalMonth?.description.ar}
                  onChange={(ar) =>
                    setEditing({ ...editing, description: { ...editing.description, ar } })
                  }
                />
                <Area
                  dir="ltr"
                  label={`${descriptionLabel} ${locale === "ar" ? "(إنجليزي)" : "(EN)"}`}
                  value={editing.description.en}
                  placeholder={originalMonth?.description.en}
                  onChange={(en) =>
                    setEditing({ ...editing, description: { ...editing.description, en } })
                  }
                />
                {editingMonth && (
                  <>
                    <Area
                      label={`${t("birthstone_home_line")} ${locale === "ar" ? "(عربي)" : "(AR)"}`}
                      value={editing.story.ar}
                      placeholder={originalMonth?.story.ar}
                      onChange={(ar) => setEditing({ ...editing, story: { ...editing.story, ar } })}
                    />
                    <Area
                      dir="ltr"
                      label={`${t("birthstone_home_line")} ${locale === "ar" ? "(إنجليزي)" : "(EN)"}`}
                      value={editing.story.en}
                      placeholder={originalMonth?.story.en}
                      onChange={(en) => setEditing({ ...editing, story: { ...editing.story, en } })}
                    />
                  </>
                )}

                {/* Image upload */}
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/50">
                    {locale === "ar" ? "صورة المجموعة" : "Collection Image"}
                  </label>
                  {editing.image ? (
                    <div className="relative overflow-hidden rounded-lg ring-1 ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={editing.image}
                        alt=""
                        className={cn(photoShape, "w-full object-cover")}
                      />
                      {imgBusy && (
                        <div className="absolute inset-0 grid place-items-center bg-black/50">
                          <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#c9a96e]/30 border-t-[#c9a96e]" />
                        </div>
                      )}
                      <div className="absolute end-2 top-2 flex gap-1">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-black/70 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-black/85">
                          <Upload className="h-3.5 w-3.5" />
                          {locale === "ar" ? "استبدال" : "Replace"}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={imgBusy}
                            className="sr-only"
                            onChange={(e) => {
                              void onPickImage(e.target.files?.[0]);
                              e.currentTarget.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={clearImage}
                          className="grid h-8 w-8 place-items-center rounded-md bg-black/70 text-white backdrop-blur transition hover:bg-rose-500/80"
                          aria-label={t("delete")}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      className={cn(
                        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-[#0a0a0a] text-sm text-white/60 transition hover:border-[#c9a96e]/50 hover:text-white",
                        photoShape,
                        imgBusy ? "cursor-wait opacity-60" : "cursor-pointer",
                      )}
                    >
                      {imgBusy ? (
                        <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#c9a96e]/30 border-t-[#c9a96e]" />
                      ) : (
                        <>
                          <Upload className="h-6 w-6" />
                          <span className="font-medium">
                            {locale === "ar" ? "ارفع صورة" : "Upload image"}
                          </span>
                          <span className="text-[11px] text-white/40">
                            {locale === "ar"
                              ? `يفضل بأبعاد أفقية (${editingMonth ? "2.15:1" : "16:9"})`
                              : `Wide / landscape (${editingMonth ? "2.15:1" : "16:9"}) recommended`}
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={imgBusy}
                        className="sr-only"
                        onChange={(e) => {
                          void onPickImage(e.target.files?.[0]);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  )}
                  {editingMonth && (
                    <p className="mt-2 text-xs leading-6 text-white/65">{t("birthstone_admin_hint")}</p>
                  )}
                </div>

                {/* Active toggle */}
                <div className="sm:col-span-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-md border border-white/10 bg-[#0a0a0a] px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {editingMonth
                          ? t("birthstone_visible")
                          : locale === "ar"
                            ? "نشطة"
                            : "Active"}
                      </p>
                      <p className="mt-0.5 text-xs text-white/50">
                        {editingMonth
                          ? t("birthstone_visible_help")
                          : locale === "ar"
                            ? "تظهر للعملاء على الصفحة الرئيسية والمتجر."
                            : "Visible to customers on the storefront."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={editing.isActive}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          isActive: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#c9a96e]"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-white/5 px-6 py-4">
                <button
                  onClick={closeModal}
                  className="rounded-md px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/[0.06]"
                >
                  {t("back")}
                </button>
                <button
                  onClick={save}
                  disabled={imgBusy || saving}
                  className="rounded-md bg-[#c9a96e] px-5 py-2 text-sm font-semibold text-[#1a1a1a] hover:bg-[#b8944d] disabled:opacity-60"
                >
                  {locale === "ar" ? "حفظ" : "Save"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={deleting}
        title={t("confirm_delete_title")}
        message={
          (pendingDelete && linkedCount(pendingDelete) > 0
            ? locale === "ar"
              ? `سيتم حذف المجموعة و‏${linkedCount(pendingDelete)} منتج مرتبط بها نهائيًا. لا يمكن التراجع.`
              : `This permanently deletes the collection and ${linkedCount(pendingDelete)} linked product${linkedCount(pendingDelete) > 1 ? "s" : ""}. This cannot be undone.`
            : locale === "ar"
              ? "سيتم حذف المجموعة نهائيًا. لا يمكن التراجع."
              : "This permanently deletes the collection. This cannot be undone.") +
          (months.some((m) => m.visible && m.slug === pendingDelete?.slug)
            ? ` ${t("birthstone_delete_note")}`
            : "")
        }
        onConfirm={confirmRemove}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={confirmMigrate}
        busy={migrating}
        destructive={false}
        title={locale === "ar" ? "ترحيل الصور" : "Migrate images"}
        message={
          locale === "ar"
            ? `ترحيل ${base64Count} صورة من base64 إلى التخزين؟`
            : `Migrate ${base64Count} base64 image${base64Count === 1 ? "" : "s"} to Storage?`
        }
        confirmLabel={locale === "ar" ? "ترحيل" : "Migrate"}
        onConfirm={() => void migrateBase64Images()}
        onCancel={() => setConfirmMigrate(false)}
      />
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/50">
        {label}
      </label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm text-white focus:border-[#c9a96e]/40 focus:outline-none"
      />
    </div>
  );
}

function Area({
  label,
  value,
  placeholder,
  dir,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  dir?: "ltr";
  onChange: (v: string) => void;
}) {
  return (
    <label className="block sm:col-span-2">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/50">
        {label}
      </span>
      <textarea
        rows={2}
        dir={dir}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-[#c9a96e]/40 focus:outline-none"
      />
    </label>
  );
}
