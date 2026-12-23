"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { fetchOrderOffers, type OrderOffer } from "@/lib/offers";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/useT";

/** What to make for the bespoke pieces of one order, with links to their requests. */
export function OrderOffers({ orderId }: { orderId: string }) {
  const { locale } = useT();
  const say = (ar: string, en: string) => (locale === "ar" ? ar : en);
  const [offers, setOffers] = useState<OrderOffer[]>([]);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      setOffers(await fetchOrderOffers(createClient(), orderId));
      setFailed(false);
    } catch { setFailed(true); }
  }, [orderId]);
  useEffect(() => { void load(); }, [load]);

  if (failed)
    return (
      <p role="alert" className="mt-3 text-sm text-red-200">
        {say("تعذّر تحميل مواصفات القطعة الخاصة.", "Couldn't load the bespoke piece's details.")}{" "}
        <button type="button" onClick={() => void load()} className="underline">{say("إعادة المحاولة", "Try again")}</button>
      </p>
    );
  return offers.map((offer) => (
    <div key={offer.token} className="mt-3 rounded-md bg-[#0a0a0a] p-3 text-sm ring-1 ring-white/5">
      <p className="text-xs text-[#c9a96e]">{offer.name[locale]}</p>
      {offer.details && <p className="mt-1 whitespace-pre-wrap break-words leading-7 text-white/80">{offer.details}</p>}
      {offer.requestId && (
        <Link href={`/admin/custom-requests?request=${offer.requestId}`} className="mt-2 inline-block border-b border-[#c9a96e]/40 text-xs text-[#c9a96e]">
          {say("فتح طلب التصميم", "Open the design request")}
        </Link>
      )}
    </div>
  ));
}
