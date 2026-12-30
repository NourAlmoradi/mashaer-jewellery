"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { LoadFailed } from "@/components/ui/LoadFailed";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { EVERY_RETURN, useFreshness } from "@/lib/freshness";
import { MAX_CHANGE_NOTE, fetchOffer, formatTimeLeft, offerCartId, offerPath, type Offer } from "@/lib/offers";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/useAuth";
import { useSecondsLeft } from "@/lib/useSecondsLeft";
import { useT } from "@/lib/useT";
import { formatPrice, whatsappUrl } from "@/lib/utils";
import { useAdminSettings } from "@/stores/adminSettings.store";
import { useCartStore } from "@/stores/cart.store";
import type { LoadState } from "@/types";

export function OfferView({ token }: { token: string }) {
  const { locale } = useT();
  const say = (ar: string, en: string) => (locale === "ar" ? ar : en);
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const addItem = useCartStore((s) => s.addItem);
  const whatsapp = useAdminSettings((s) => s.store.whatsapp);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const loadedAt = useRef<number | null>(null);
  const secondsLeft = useSecondsLeft(offer);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setOffer(await fetchOffer(createClient(), token));
      loadedAt.current = Date.now();
      setState("ready");
    } catch {
      // An offer already on screen stays there.
      setState((s) => (s === "ready" ? s : "failed"));
    }
  }, [token]);

  // Read once auth settles: a signed-in read also puts the offer in the customer's account.
  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, user?.id, load]);

  // A customer told on WhatsApp that the offer was renewed comes back to this tab.
  useFreshness(
    { key: `offer-${token}`, loadedAt: () => loadedAt.current, failed: () => state === "failed", refresh: load },
    EVERY_RETURN,
  );

  const ended = offer?.state === "open" && secondsLeft === 0;
  useEffect(() => {
    if (!ended) return;
    // One second past the end, so the server also counts it as expired.
    const timer = setTimeout(() => void load(), 1000);
    return () => clearTimeout(timer);
  }, [ended, offer, load]);

  if (state === "loading")
    return (
      <SkeletonGroup className="container-h grid gap-10 py-12 lg:grid-cols-2 lg:py-20">
        <Skeleton className="aspect-square w-full rounded-2xl" />
        <div className="space-y-5 lg:pt-8">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-12 w-full" />
        </div>
      </SkeletonGroup>
    );
  if (state === "failed")
    return (
      <div className="container-h py-20">
        <LoadFailed onRetry={load} />
      </div>
    );
  if (!offer)
    return (
      <div className="container-h py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">{say("لم نجد هذا العرض", "We couldn't find this offer")}</h1>
        <p className="mt-3 text-[var(--color-ink-muted)]">
          {say("تأكّد من الرابط كما وصلك من مشاعر.", "Please check the link you received from Mashaer.")}
        </p>
        <Link href="/bespoke" className="btn btn-gold btn-lg mt-6">{say("صمّم قطعتك", "Design your piece")}</Link>
      </div>
    );

  const buy = () => {
    addItem({ productId: offerCartId(token), slug: "", name: offer.name, price: offer.price, qty: 1, image: offer.image, details: offer.details });
    if (!user) {
      toast.message(say("سجّل الدخول أو أنشئ حسابًا لإتمام الشراء", "Sign in or create an account to complete your purchase"));
      router.push("/account?redirect=/checkout");
      return;
    }
    router.push("/checkout");
  };

  const askForChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await fetch(`/api/bespoke/offer/${token}/change`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() }),
      });
      // 409: the offer changed meanwhile, so show what it is now.
      if (!response.ok && response.status !== 409) throw new Error("change");
      await load();
      setAsking(false);
      if (response.ok) toast.success(say("وصلنا طلب التعديل", "We received your change request"));
      else toast.error(say("تغيّر العرض. راجع حالته الآن.", "The offer has changed. Please check it again."));
    } catch {
      toast.error(say("تعذّر إرسال التعديل. حاول مرة أخرى.", "Couldn't send your request. Please try again."));
    } finally {
      setSending(false);
    }
  };

  const link = typeof window === "undefined" ? "" : window.location.origin + offerPath(token);
  const wa = whatsappUrl(whatsapp, say(`مرحبًا مشاعر، أريد متابعة عرضي الخاص: ${link}`, `Hello Mashaer, I'd like to follow up on my private offer: ${link}`));
  const whatsappButton = wa && (
    <a href={wa} target="_blank" rel="noreferrer" className="btn btn-outline btn-lg mt-6 w-full">
      <MessageCircle className="h-4 w-4" />
      {say("تواصل معنا على واتساب", "Contact us on WhatsApp")}
    </a>
  );

  return (
    <div className="container-h grid gap-10 py-12 lg:grid-cols-2 lg:gap-16 lg:py-20">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[var(--color-bg-secondary)]">
        <ProductPhoto src={offer.image} alt={offer.name[locale]} sizes="(min-width: 1024px) 50vw, 100vw" priority />
      </div>
      <div className="lg:pt-6">
        <p className="text-xs font-semibold text-[var(--color-primary-dark)]">{say("عرض خاص بك", "Your private offer")}</p>
        <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">{offer.name[locale]}</h1>
        <p className="mt-4 font-display text-2xl font-semibold text-[var(--color-primary-dark)]">{formatPrice(offer.price, locale)}</p>
        {offer.details && <p className="mt-5 whitespace-pre-wrap break-words leading-8 text-[var(--color-ink-muted)]">{offer.details}</p>}

        {offer.state === "open" && (
          <>
            <p className="mt-6 flex items-center gap-2 text-sm text-[var(--color-ink-muted)]">
              <Clock className="h-4 w-4 text-[var(--color-primary)]" />
              {say("الوقت المتبقي للعرض:", "Time left on this offer:")} {formatTimeLeft(secondsLeft, locale)}
            </p>
            <button type="button" onClick={buy} className="btn btn-gold btn-lg mt-6 w-full">
              <ShoppingBag className="h-4 w-4" />
              {say("شراء", "Buy")}
            </button>
            {asking ? (
              <form onSubmit={askForChange} className="mt-5 rounded-xl bg-white p-5 ring-1 ring-[var(--color-border)]">
                <label className="label" htmlFor="offer-note">{say("ما التعديل الذي تريده؟", "What would you like to change?")}</label>
                <textarea id="offer-note" rows={4} required maxLength={MAX_CHANGE_NOTE} value={note} onChange={(e) => setNote(e.target.value)} className="input resize-none" />
                <p className="mt-2 text-xs leading-6 text-[var(--color-ink-muted)]">
                  {say("سيتوقف العرض الحالي حتى نرسل لك العرض المعدّل.", "This offer pauses until we send you the updated one.")}
                </p>
                <div className="mt-4 flex gap-3">
                  <button type="submit" disabled={sending || !note.trim()} className="btn btn-gold btn-md disabled:opacity-50">{say("إرسال التعديل", "Send request")}</button>
                  <button type="button" onClick={() => setAsking(false)} className="btn btn-ghost btn-md">{say("إلغاء", "Cancel")}</button>
                </div>
              </form>
            ) : (
              <button type="button" onClick={() => setAsking(true)} className="btn btn-outline btn-lg mt-3 w-full">{say("أريد تعديلًا", "Request a change")}</button>
            )}
          </>
        )}
        {offer.state === "expired" && (
          <Notice title={say("انتهت مدة العرض", "This offer has expired")} body={say("راسلنا لتجديده. قد يتغيّر السعر.", "Message us to renew it. The price may change.")}>{whatsappButton}</Notice>
        )}
        {offer.state === "change_requested" && (
          <Notice title={say("وصلنا طلب التعديل", "We received your change request")} body={say("سنرسل لك العرض المعدّل على هذا الرابط نفسه.", "Your updated offer will appear at this same link.")}>
            <p className="mt-4 whitespace-pre-wrap break-words border-s-2 border-[var(--color-primary)] ps-4 text-sm leading-7">{offer.changeNote}</p>
          </Notice>
        )}
        {offer.state === "bought" && (
          <Notice title={say("تم شراء هذه القطعة", "This piece has been purchased")} body={say("شكرًا لك. بدأنا العمل عليها.", "Thank you. We've started working on it.")}>
            {offer.orderId && <Link href={`/order-confirmation/${offer.orderId}`} className="btn btn-gold btn-lg mt-6 w-full">{say("عرض الطلب", "View order")}</Link>}
          </Notice>
        )}
      </div>
    </div>
  );
}

function Notice({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mt-8 rounded-xl bg-white p-6 ring-1 ring-[var(--color-border)]">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm leading-7 text-[var(--color-ink-muted)]">{body}</p>
      {children}
    </div>
  );
}
