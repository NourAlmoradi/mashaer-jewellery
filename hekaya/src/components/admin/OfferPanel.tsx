"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import type { BespokeStatus } from "@/lib/bespoke";
import { prepareImage } from "@/lib/image";
import { MAX_OFFER_DETAILS, formatTimeLeft, offerPath, type Offer, type OfferState } from "@/lib/offers";
import { useSecondsLeft } from "@/lib/useSecondsLeft";
import { useT } from "@/lib/useT";
import { formatPrice, whatsappUrl } from "@/lib/utils";
import type { Locale } from "@/types";

const STATES: Record<OfferState, { ar: string; en: string }> = {
  open: { ar: "متاح للشراء", en: "Open" },
  expired: { ar: "انتهى", en: "Expired" },
  change_requested: { ar: "الزبون يريد تعديلًا", en: "Change requested" },
  bought: { ar: "تم الشراء", en: "Bought" },
};
const field = "mt-2 block w-full rounded border border-white/15 bg-[#202020] p-3 text-sm text-white";

/** Creates, renews, stops and shares one request's private offer. The form starts from the saved offer, so `key` it by both. */
export function OfferPanel({ request, onSaved }: {
  request: { id: string; name: string; phone: string; locale: Locale; offer: Offer | null };
  onSaved: (offer: Offer, status?: BespokeStatus) => void;
}) {
  const { locale } = useT();
  const say = (ar: string, en: string) => (locale === "ar" ? ar : en);
  const { offer } = request;
  const secondsLeft = useSecondsLeft(offer);
  const state: OfferState | undefined = offer?.state === "open" && secondsLeft === 0 ? "expired" : offer?.state;
  const [price, setPrice] = useState(offer ? String(offer.price) : "");
  const [details, setDetails] = useState(offer?.details ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const blob = await prepareImage(file, { maxDim: 1200, quality: 0.82, stripMetadata: true });
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch { toast.error(say("تعذّر فتح الصورة. اختر صورة أصغر من 12 ميغابايت.", "Couldn't open the image. Choose one under 12 MB.")); }
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const body = new FormData();
      body.set("id", request.id); body.set("price", price); body.set("details", details);
      if (offer) body.set("version", offer.version);
      if (photo) body.set("image", photo.blob, "offer.jpg");
      const response = await fetch("/api/admin/custom-requests/offer", { method: "POST", body });
      const data = await response.json().catch(() => null);
      if (data?.error === "changed") { onSaved(data.offer); toast.error(say("تغيّر العرض بعد أن فتحته. راجعه ثم احفظ من جديد.", "The offer changed after you opened it. Check it, then save again.")); return; }
      if (response.status === 409) { toast.error(say("اشترى الزبون هذا العرض. حدّث القائمة.", "The customer already bought this offer. Refresh the list.")); return; }
      if (!response.ok) throw new Error("save");
      onSaved(data.offer, data.status);
      setPhoto(null);
      toast.success(say("العرض متاح لمدة 24 ساعة. أرسل الرابط للزبون.", "The offer is open for 24 hours. Send the link to the customer."));
    } catch { toast.error(say("تعذّر حفظ العرض. حاول مجددًا.", "Couldn't save the offer. Try again.")); }
    finally { setSaving(false); }
  };

  const stop = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/custom-requests/offer", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: request.id }) });
      if (!response.ok) throw new Error("stop");
      const stopped = ((await response.json()) as { offer: Offer }).offer;
      onSaved(stopped);
      if (stopped.state === "bought") toast.error(say("اشترى الزبون هذا العرض قبل إيقافه.", "The customer bought this offer before it was stopped."));
      else toast.success(say("توقف العرض. يمكنك تجديده متى شئت.", "The offer is stopped. You can renew it at any time."));
    } catch { toast.error(say("تعذّر إيقاف العرض. حاول مجددًا.", "Couldn't stop the offer. Try again.")); }
    finally { setSaving(false); }
  };

  const link = offer ? window.location.origin + offerPath(offer.token) : "";
  // The message goes to the customer, so it follows the language of their request.
  const whatsapp = offer && whatsappUrl(request.phone, request.locale === "ar"
    ? `مرحبًا ${request.name}، عرض قطعتك من مشاعر جاهز بسعر ${formatPrice(offer.price, "ar")}. الوقت المتبقي للعرض: ${formatTimeLeft(secondsLeft, "ar")}\n${link}`
    : `Hello ${request.name}, your Mashaer piece is ready to order at ${formatPrice(offer.price, "en")}. Time left on the offer: ${formatTimeLeft(secondsLeft, "en")}\n${link}`);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success(say("تم نسخ الرابط", "Link copied")); }
    catch { toast.error(say("تعذّر النسخ", "Couldn't copy")); }
  };
  const preview = photo?.url ?? offer?.image;

  return <section aria-label={say("عرض الشراء", "Purchase offer")} className="mt-8 border-t border-white/10 pt-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm text-[#c9a96e]">{say("عرض الشراء", "Purchase offer")}</h3>{offer && state && <span className="rounded border border-white/15 px-3 py-1 text-xs text-white/70">{STATES[state][locale]}{state === "open" && <> · {say("المتبقي:", "left:")} {formatTimeLeft(secondsLeft, locale)}</>}</span>}</div>
    {offer?.changeNote && <div className="mt-4 border border-amber-200/15 bg-amber-200/5 p-4 text-sm leading-7 text-amber-100/80"><p className="text-xs text-amber-100/60">{say("التعديل المطلوب", "Requested change")}</p><p className="mt-1 whitespace-pre-wrap break-words">{offer.changeNote}</p></div>}
    {/* A bought offer without an order id lost its order with the deleted account, so it can be renewed. */}
    {offer?.state === "bought" && offer.orderId ? <div className="mt-4 flex flex-wrap gap-5">
        <a href={offer.image} target="_blank" rel="noreferrer" className="relative block size-44 shrink-0 overflow-hidden rounded border border-white/10"><Image src={offer.image} alt={say("صورة العرض", "Offer photo")} fill unoptimized sizes="176px" className="object-cover" /></a>
        <div className="min-w-0 flex-1 text-sm leading-7 text-white/70">
          <p>{say("اشترى الزبون القطعة بسعر", "The customer bought this piece for")} {formatPrice(offer.price, locale)}. <Link href="/admin/orders" className="border-b border-[#c9a96e]/40 text-[#c9a96e]">{say("الطلب", "Order")} <span dir="ltr">{offer.orderId}</span></Link></p>
          {offer.details && <p className="mt-3 whitespace-pre-wrap break-words text-white/80">{offer.details}</p>}
        </div>
      </div>
      : <>
        {state === "open" && <div className="mt-4 flex flex-wrap gap-3">{whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded bg-[#c9a96e] px-4 py-3 text-xs font-semibold text-[#1a1a1a]"><MessageCircle size={15} />{say("إرسال العرض على واتساب", "Send offer on WhatsApp")}</a>}<button type="button" onClick={() => void copy()} className="flex items-center gap-2 rounded border border-white/15 px-4 py-3 text-xs text-white/70"><Copy size={15} />{say("نسخ الرابط", "Copy link")}</button><button type="button" disabled={saving} onClick={() => void stop()} className="rounded border border-red-300/30 px-4 py-3 text-xs text-red-200 disabled:opacity-40">{say("إيقاف العرض", "Stop offer")}</button></div>}
        <form onSubmit={save} className="mt-5 grid gap-5 sm:grid-cols-[180px_1fr]">
          <label className="cursor-pointer text-xs text-white/50">{say("صورة القطعة", "Piece photo")}<span className="relative mt-2 grid aspect-square w-full place-items-center overflow-hidden rounded border border-dashed border-white/20 bg-[#202020] p-3 text-center focus-within:border-[#c9a96e]">{preview ? <Image src={preview} alt={say("صورة العرض", "Offer photo")} fill unoptimized sizes="180px" className="object-cover" /> : say("اختر صورة", "Choose a photo")}<input type="file" accept="image/*" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></span></label>
          <div className="space-y-4">
            <label className="block text-xs text-white/50">{say("السعر النهائي (درهم)", "Final price (AED)")}<input type="number" min="1" max="99999999" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} className={field} dir="ltr" /></label>
            <label className="block text-xs text-white/50">{say("التفاصيل (اختياري)", "Details (optional)")}<textarea rows={3} maxLength={MAX_OFFER_DETAILS} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={say("المعدن، الحجر، المقاس، مدة التنفيذ", "Metal, stone, size, making time")} className={`${field} resize-none`} /></label>
            <button type="submit" disabled={saving || !preview || !price} className="rounded bg-[#c9a96e] px-5 py-3 text-xs font-semibold text-[#1a1a1a] disabled:opacity-40">{offer ? say("حفظ وتجديد 24 ساعة", "Save and renew for 24 hours") : say("إنشاء عرض لمدة 24 ساعة", "Create a 24-hour offer")}</button>
          </div>
        </form>
      </>}
  </section>;
}
