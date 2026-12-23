"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LoadFailed } from "@/components/ui/LoadFailed";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { HOURLY, useFreshness } from "@/lib/freshness";
import { fetchMyOffers, offerPath, type Offer, type OfferState } from "@/lib/offers";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/useT";
import { cn, formatPrice } from "@/lib/utils";

const STATES: Record<Exclude<OfferState, "bought">, { ar: string; en: string; badge: string }> = {
  open: { ar: "متاح للشراء", en: "Ready to buy", badge: "badge-gold" },
  expired: { ar: "انتهت مدته", en: "Expired", badge: "" },
  change_requested: { ar: "طلبت تعديلًا", en: "Change requested", badge: "" },
};

/** The customer's private offers. Shows nothing when there are none, which is the usual case. */
export function MyOffers() {
  const { locale, t } = useT();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [failed, setFailed] = useState(false);
  const loadedAt = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      setOffers(await fetchMyOffers(createClient()));
      loadedAt.current = Date.now();
      setFailed(false);
    } catch {
      if (loadedAt.current === null) setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useFreshness({ key: "account-offers", loadedAt: () => loadedAt.current, refresh: load }, HOURLY);

  const title = locale === "ar" ? "عروضي الخاصة" : "My private offers";
  if (failed) return <LoadFailed compact onRetry={load} className="mb-8" />;
  if (offers.length === 0) return null;
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-display text-xl font-semibold">{title}</h2>
      <div className="space-y-3">
        {offers.map((offer) => {
          const state = STATES[offer.state as keyof typeof STATES];
          return (
            <div key={offer.token} className="flex flex-wrap items-center gap-4 rounded-lg bg-white p-5 ring-1 ring-[var(--color-border)]">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-[var(--color-bg-secondary)]">
                <ProductPhoto src={offer.image} alt={offer.name[locale]} sizes="64px" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{offer.name[locale]}</p>
                <p className="mt-0.5 text-sm text-[var(--color-primary-dark)]">{formatPrice(offer.price, locale)}</p>
              </div>
              <span className={cn("badge", state.badge)}>{state[locale]}</span>
              <Link href={offerPath(offer.token)} className="btn btn-outline btn-sm">{t("view")}</Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
