"use client";

import Image from "next/image";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useT } from "@/lib/useT";
import { cn } from "@/lib/utils";
import type { MonthEdition } from "@/lib/birthstones";
import type { Collection, Product } from "@/types";

const BUTTON = "grid h-8 w-8 shrink-0 place-items-center rounded-md ring-1 transition disabled:opacity-40";

/** All twelve birth months, as customers get them, with the controls to hide, edit or empty each one. */
export function BirthMonths({
  months,
  collections,
  products,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  months: MonthEdition[];
  collections: Collection[];
  products: Product[];
  /** A visibility change is being saved. */
  busy: boolean;
  onToggle: (month: MonthEdition) => void;
  onEdit: (month: MonthEdition) => void;
  onDelete: (collection: Collection) => void;
}) {
  const { t, tx, locale } = useT();
  return (
    <>
      <p className="mt-6 max-w-3xl text-sm leading-6 text-white/60">{t("birthstone_admin_help")}</p>
      <ul className="mt-6 grid gap-4 xl:grid-cols-2">
        {months.map((month) => {
          const collection = collections.find((c) => c.slug === month.slug);
          const pieces = products.filter((p) => p.isActive && p.collection === collection?.id).length;
          const status = pieces > 0
            ? `${pieces} ${locale === "ar" ? "منتج" : "products"}`
            : t("birthstone_no_products");
          return (
            <li
              key={month.slug}
              className={cn("rounded-xl border bg-[#141414] p-4", month.visible ? "border-white/10" : "border-white/5")}
            >
              <div className="flex items-center gap-3">
                <Image
                  src={month.cover}
                  alt=""
                  width={112}
                  height={52}
                  className={cn("h-[37px] w-20 shrink-0 rounded-md object-cover sm:h-[52px] sm:w-28", !month.visible && "opacity-40")}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("font-display text-lg font-semibold leading-6", month.visible ? "text-white" : "text-white/50")}>
                    {tx(month.month)} · {tx(month.name)}
                  </p>
                  <p className="mt-0.5 text-xs text-white/50">
                    {!month.visible && <span className="font-semibold text-amber-300">{t("birthstone_hidden")} · </span>}
                    {status}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => onToggle(month)}
                    disabled={busy}
                    title={t(month.visible ? "birthstone_hide" : "birthstone_show")}
                    aria-label={`${t(month.visible ? "birthstone_hide" : "birthstone_show")} ${tx(month.month)}`}
                    className={cn(BUTTON, "text-white/80 ring-white/10 hover:bg-white/[0.06]")}
                  >
                    {month.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => onEdit(month)}
                    title={t("edit")}
                    aria-label={`${t("birthstone_edit")} ${tx(month.month)}`}
                    className={cn(BUTTON, "text-white/80 ring-white/10 hover:bg-white/[0.06]")}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {collection && (
                    <button
                      onClick={() => onDelete(collection)}
                      title={t("delete")}
                      aria-label={`${t("delete")} ${tx(month.month)}`}
                      className={cn(BUTTON, "text-rose-400 ring-rose-400/20 hover:bg-rose-500/10")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <dl className="mt-3 space-y-1 text-xs leading-5 text-white/70">
                <div>
                  <dt className="inline text-white/40">{t("birthstone_card_line")}: </dt>
                  <dd className="inline">{tx(month.description)}</dd>
                </div>
                <div>
                  <dt className="inline text-white/40">{t("birthstone_home_line")}: </dt>
                  <dd className="inline">{tx(month.story)}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </>
  );
}
