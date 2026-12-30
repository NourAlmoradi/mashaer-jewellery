"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  CreditCard,
  Smartphone,
  Wallet,
  QrCode,
  MapPin,
} from "lucide-react";
import { useT } from "@/lib/useT";
import { useCartStore, useCartSubtotal } from "@/stores/cart.store";
import { useOrdersStore } from "@/stores/orders.store";
import { useAuth } from "@/lib/supabase/useAuth";
import { useAdminSettings } from "@/stores/adminSettings.store";
import { formatPrice, cn } from "@/lib/utils";
import type { OrderItem, Product, ShippingAddress } from "@/types";
import { useCatalogStore } from "@/stores/catalog.store";
import { LoadFailed } from "@/components/ui/LoadFailed";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { toast } from "sonner";
import {
  PlaceholderJewel,
  kindFromCategory,
} from "@/components/ui/PlaceholderJewel";
import { useProducts } from "@/lib/useProducts";
import { useAddressesStore } from "@/stores/addresses.store";
import type { Address } from "@/lib/supabase/addresses";
import { createClient } from "@/lib/supabase/client";
import { fetchOffer, offerTokenOf } from "@/lib/offers";
import { EMIRATES, emirateKeyFrom, emirateLabel } from "@/lib/emirates";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// UAE mobile: 05XXXXXXXX or +9715XXXXXXXX (spaces/dashes stripped before test).
const UAE_PHONE_RE = /^(?:\+9715|05)\d{8}$/;
// A read this recent counts as checkout's own, so a full page load is not read twice.
const FRESH_MS = 10_000;

export default function CheckoutClient() {
  const { t, locale, dir } = useT();
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const subtotal = useCartSubtotal();
  const qrChoice = useCartStore((s) => s.qrChoice);
  const setQrChoice = useCartStore((s) => s.setQrChoice);
  const clear = useCartStore((s) => s.clear);
  const reconcilePrices = useCartStore((s) => s.reconcilePrices);
  const updateOffers = useCartStore((s) => s.updateOffers);
  const removeUnavailable = useCartStore((s) => s.removeUnavailable);
  const addOrder = useOrdersStore((s) => s.addOrder);
  const { user } = useAuth();
  const allProducts = useProducts();
  const catalogLoadedAt = useCatalogStore((s) => s.loadedAt);
  const refreshCatalog = useCatalogStore((s) => s.refresh);
  const shippingRates = useAdminSettings((s) => s.shipping);
  const ratesLoaded = useAdminSettings((s) => s.loaded);
  const ratesFailed = useAdminSettings((s) => s.failed);
  const refreshRates = useAdminSettings((s) => s.refresh);
  const [openedAt] = useState(() => Date.now());

  // Resolve the admin-configured rate from the canonical emirate key. Handles
  // legacy stored labels too, since emirateKeyFrom normalises label → key.
  const rateForEmirate = (em: string): number => {
    const key = emirateKeyFrom(em) as keyof typeof shippingRates;
    return shippingRates[key] ?? shippingRates.dubai;
  };

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [shipping, setShipping] = useState<ShippingAddress>({
    fullName: "",
    email: "",
    phone: "",
    addressLine: "",
    city: "",
    emirate: "dubai", // canonical key (see lib/emirates); label rendered via emirateLabel
    postalCode: "",
    notes: "",
  });
  const [payment, setPayment] = useState<"card" | "apple_pay" | "paypal">(
    "card",
  );
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false); // guard: order submitted, cart cleared
  // Set when cart line prices were bumped to match the live catalog (H6).
  const [priceNotice, setPriceNotice] = useState(false);
  const [offerNotice, setOfferNotice] = useState(false);
  // Inline validation errors for step 1 (M12).
  const [errors, setErrors] = useState<{ email?: string; phone?: string }>({});

  // Saved addresses from the account address book (Supabase-backed).
  const savedAddresses = useAddressesStore((s) => s.addresses);
  const loadAddresses = useAddressesStore((s) => s.load);
  const [usedAddressId, setUsedAddressId] = useState<string | null>(null);

  const applySavedAddress = (a: Address) => {
    setShipping((s) => ({
      ...s,
      fullName: a.fullName,
      phone: a.phone,
      addressLine: a.addressLine,
      city: a.city,
      emirate: emirateKeyFrom(a.emirate), // store the canonical key
    }));
    setUsedAddressId(a.id);
  };

  // Wait for Zustand persist to hydrate from localStorage to avoid
  // flashing the "empty cart" screen before items load.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    void loadAddresses();
    // Re-read what the order is priced from, unless a read is in flight or just landed.
    const catalog = useCatalogStore.getState();
    const catalogRecent = catalog.loadedAt !== null && catalog.loadedAt >= openedAt - FRESH_MS;
    if (catalog.status !== "loading" && !catalogRecent) void catalog.refresh();
    // Not loaded and not failed means the store's first read is still in flight.
    const settings = useAdminSettings.getState();
    const settingsStale = settings.loaded
      ? (settings.loadedAt ?? 0) < openedAt - FRESH_MS
      : settings.failed;
    if (settingsStale) void settings.refresh();
  }, [loadAddresses, openedAt]);

  // Matches the cart to a catalogue read: unavailable lines go first, then prices
  // follow the catalogue so place_order accepts them. Safe to run more than once.
  const reconcile = useCallback(
    (products: Product[]) => {
      const byId = new Map(products.map((p) => [p.id, p]));
      const removed = removeUnavailable((id) => offerTokenOf(id) !== null || byId.get(id)?.isActive === true);
      for (const line of removed)
        toast.warning(t("checkout_item_removed").replace("{name}", line.name[locale]));
      if (reconcilePrices((id) => byId.get(id)?.price) > 0) setPriceNotice(true);
    },
    [removeUnavailable, reconcilePrices, t, locale],
  );

  // The same for private offers: a closed one leaves the cart, a renewed one takes its new price,
  // details and photo. False when they could not be read, and then the cart is left as it is.
  const reconcileOffers = useCallback(async (): Promise<boolean> => {
    const tokens = useCartStore.getState().items.flatMap((i) => offerTokenOf(i.productId) ?? []);
    if (tokens.length === 0) return true;
    try {
      const supabase = createClient();
      const offers = new Map(
        await Promise.all(tokens.map(async (token) => [token, await fetchOffer(supabase, token)] as const)),
      );
      const offerOf = (id: string) => offers.get(offerTokenOf(id) ?? "");
      // A line added while this read ran was not asked about, so it stays.
      const removed = removeUnavailable((id) => offerOf(id) === undefined || offerOf(id)?.state === "open");
      for (const line of removed)
        toast.warning(t("checkout_offer_removed").replace("{name}", line.name[locale]));
      if (updateOffers(offerOf) > 0) setOfferNotice(true);
      return true;
    } catch {
      return false;
    }
  }, [removeUnavailable, updateOffers, t, locale]);

  useEffect(() => {
    void reconcileOffers();
  }, [reconcileOffers]);

  // Only a read made during this visit may remove lines; a cached or failed one never does.
  const catalogFresh = catalogLoadedAt !== null && catalogLoadedAt >= openedAt - FRESH_MS;
  useEffect(() => {
    if (catalogFresh) reconcile(allProducts);
  }, [catalogFresh, allProducts, reconcile]);

  const pieces = items.reduce((sum, i) => sum + i.qty, 0);
  const sub = subtotal;
  // Delivery is charged by emirate (admin-configured). No free-delivery threshold.
  // Until the saved rates are read, the defaults are not the shop's prices.
  const ship = ratesLoaded ? rateForEmirate(shipping.emirate) : null;
  const total = sub + (ship ?? 0);

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#f2f0ec] py-20">
        <div className="container-h flex flex-col items-center justify-center gap-4 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#c9a96e]/30 border-t-[#c9a96e]" />
          <p className="text-sm text-[var(--color-ink-muted)]">
            {locale === "ar" ? "جارٍ التحميل…" : "Loading…"}
          </p>
        </div>
      </div>
    );
  }

  // After placing, show a spinner while router.push navigates —
  // this prevents the empty-cart screen from flashing.
  if (placed) {
    return (
      <div className="min-h-screen bg-[#f2f0ec] py-20">
        <div className="container-h flex flex-col items-center justify-center gap-4 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#c9a96e]/30 border-t-[#c9a96e]" />
          <p className="text-sm text-[var(--color-ink-muted)]">
            {locale === "ar" ? "جارٍ تأكيد طلبك…" : "Confirming your order…"}
          </p>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-h py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">
          {t("cart_empty")}
        </h1>
        <p className="mt-3 text-[var(--color-ink-muted)]">
          {t("cart_empty_d")}
        </p>
        <Link href="/products" className="btn btn-gold btn-lg mt-6">
          {t("cart_continue")}
        </Link>
      </div>
    );
  }

  const goNext = () => {
    if (step === 1) {
      if (
        !shipping.fullName ||
        !shipping.email ||
        !shipping.phone ||
        !shipping.addressLine ||
        !shipping.city
      ) {
        toast.error(
          locale === "ar"
            ? "يرجى تعبئة كل الحقول"
            : "Please complete all required fields",
        );
        return;
      }
      // Format checks — the email receives the order + QR memory links, and the
      // phone is what the courier calls, so a silent typo is costly (M12).
      const nextErrors: { email?: string; phone?: string } = {};
      if (!EMAIL_RE.test(shipping.email.trim())) {
        nextErrors.email =
          locale === "ar"
            ? "يرجى إدخال بريد إلكتروني صحيح"
            : "Enter a valid email address";
      }
      if (!UAE_PHONE_RE.test(shipping.phone.replace(/[\s-]/g, ""))) {
        nextErrors.phone =
          locale === "ar"
            ? "يرجى إدخال رقم إماراتي صحيح (05XXXXXXXX)"
            : "Enter a valid UAE mobile (05XXXXXXXX)";
      }
      setErrors(nextErrors);
      if (nextErrors.email || nextErrors.phone) return;
    }
    setStep((s) => (s === 3 ? s : ((s + 1) as 1 | 2 | 3)));
  };

  const rereadCatalog = async (): Promise<boolean> => {
    const read = await refreshCatalog();
    if (read) reconcile(useCatalogStore.getState().products);
    return read;
  };

  const placeOrder = async () => {
    if (!user) {
      toast.error(
        locale === "ar"
          ? "يجب تسجيل الدخول لإتمام الطلب"
          : "Please sign in to place your order",
      );
      // Carry the return path. AuthForm, GoogleSignInButton and CartDrawer all
      // already honour ?redirect — only this call site forgot, so a customer who
      // reached the final step signed-out was dropped on the homepage and had to
      // find their cart again (M10).
      router.push("/account?redirect=/checkout");
      return;
    }
    setPlacing(true);
    // place_order compares only an offer's price, so its details and photo are checked here.
    const read = await reconcileOffers();
    if (!read || useCartStore.getState().items !== items) {
      setPlacing(false);
      if (read) {
        setStep(2);
        window.scrollTo({ top: 0 });
      } else toast.error(t("checkout_failed"));
      return;
    }
    const orderItems: OrderItem[] = items.map((i) => ({
      productId: i.productId,
      name: i.name,
      qty: i.qty,
      price: i.price,
      variationLabel: i.variationLabel,
    }));

    // The order id and every QR token are minted by `place_order` from the
    // validated line items — the browser no longer generates security-relevant
    // identifiers (H10). Totals are recomputed server-side too, so nothing here
    // is authoritative.
    let id: string;
    try {
      const minted = await addOrder({
        customerName: shipping.fullName,
        email: shipping.email,
        items: orderItems,
        qrChoice,
        shippingAddress: shipping,
        paymentMethod: payment,
        locale,
      });
      if (!minted) throw new Error("not-signed-in");
      id = minted;
    } catch (e) {
      const msg = (e as Error)?.message ?? "";
      // The cart no longer matches what is for sale: re-read that part, then match the cart to it.
      const reread = /offer/i.test(msg)
        ? reconcileOffers
        : /price/i.test(msg) && /catalog/i.test(msg)
          ? rereadCatalog
          : null;
      if (reread) {
        const before = new Map(items.map((i) => [i.productId, i.price]));
        const read = await reread();
        setPlacing(false);
        const after = useCartStore.getState().items;
        const repriced = after.some((i) => before.get(i.productId) !== i.price);
        if (!read || (after.length === before.size && !repriced)) {
          toast.error(t("checkout_failed"));
          return;
        }
        setStep(2);
        if (repriced) toast.error(t("checkout_price_changed"));
        return;
      }
      setPlacing(false);
      // Every other server-side rejection used to collapse into the generic
      // "Could not place the order" — so a customer hit the same opaque failure
      // on every retry with no idea what to change. Map each to the step that
      // can actually fix it.
      if (/unknown emirate/i.test(msg)) {
        setStep(1);
        toast.error(t("checkout_unknown_emirate"));
        return;
      }
      if (/bad quantity/i.test(msg)) {
        setStep(2);
        toast.error(t("checkout_bad_quantity"));
        return;
      }
      if (/bad customer name/i.test(msg)) {
        setStep(1);
        toast.error(t("checkout_bad_name"));
        return;
      }
      toast.error(t("checkout_failed"));
      return;
    }
    // Fire-and-forget: send confirmation + memory + admin emails. The route
    // re-fetches the order server-side, so we only pass the id + locale.
    // Never block checkout UX if the mail provider is slow.
    void fetch("/api/email/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId: id, locale }),
    }).catch(() => {});
    clear();
    setPlaced(true);
    // replace() so the back button doesn't return to the checkout flow
    router.replace(`/order-confirmation/${id}`);
  };

  const steps = [t("step_shipping"), t("step_review"), t("step_payment")];

  return (
    <div className="min-h-screen bg-[#f2f0ec] py-10 lg:py-14">
      <div className="container-h">
        {/* Stepper */}
        <div className="mx-auto mb-10 flex max-w-xl items-center justify-center">
          {steps.map((label, idx) => {
            const n = (idx + 1) as 1 | 2 | 3;
            const done = step > n;
            const active = step === n;
            return (
              <div
                key={label}
                className="flex flex-1 items-center last:flex-none"
              >
                <div className="flex flex-col items-center gap-2">
                  <div
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-full text-sm font-semibold transition-all",
                      active &&
                        "bg-[#b8955a] text-white shadow-md shadow-[#b8955a]/30",
                      done && "bg-[#b8955a] text-white",
                      !active &&
                        !done &&
                        "border-2 border-gray-300 bg-white text-gray-400",
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : n}
                  </div>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      active ? "text-[#b8955a]" : "text-gray-400",
                    )}
                  >
                    {label}
                  </span>
                </div>
                {n < 3 && (
                  <div
                    className={cn(
                      "mx-3 mb-5 h-px flex-1 transition",
                      done ? "bg-[#b8955a]" : "bg-gray-200",
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Price-change notice (H6): cart line prices were updated to match the
            live catalog before the customer submits. */}
        {priceNotice && (
          <div className="mx-auto mb-6 max-w-xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">
            {locale === "ar"
              ? "تم تحديث أسعار بعض المنتجات لتطابق الكتالوج الحالي. يرجى مراجعة الإجمالي قبل المتابعة."
              : "Some prices were updated to match the current catalogue. Please review your total before continuing."}
          </div>
        )}
        {offerNotice && (
          <div className="mx-auto mb-6 max-w-xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">
            {t("checkout_offer_changed")}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          {/* Main panel */}
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            {/* ── Step 1: Shipping ── */}
            {step === 1 && (
              <div className="rounded-xl bg-white p-6 shadow-sm sm:p-8">
                <h2 className="mb-6 font-display text-2xl font-semibold text-gray-900">
                  {t("step_shipping")}
                </h2>

                {/* Saved addresses picker */}
                {savedAddresses.length > 0 && (
                  <div className="mb-6 rounded-lg border border-[#e5ddd0] bg-[#f9f6f1] p-4">
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8a6840]">
                      <MapPin className="h-3.5 w-3.5" />
                      {locale === "ar"
                        ? "العناوين المحفوظة"
                        : "Saved addresses"}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedAddresses.map((a) => {
                        const active = usedAddressId === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => applySavedAddress(a)}
                            className={cn(
                              "rounded-md border px-3 py-2.5 text-start text-xs transition",
                              active
                                ? "border-[#b8955a] bg-white shadow-sm"
                                : "border-[#e5ddd0] bg-white/60 hover:border-[#b8955a]/60 hover:bg-white",
                            )}
                          >
                            <p className="font-semibold text-gray-800">
                              {a.fullName}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-gray-500">
                              {a.addressLine}
                              {a.city ? `، ${a.city}` : ""}
                            </p>
                            <p className="text-[11px] text-gray-400">
                              {a.phone}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label={t("full_name")}
                    value={shipping.fullName}
                    onChange={(v) => setShipping({ ...shipping, fullName: v })}
                  />
                  <Field
                    label={t("email")}
                    type="email"
                    value={shipping.email}
                    error={errors.email}
                    onChange={(v) => {
                      setShipping({ ...shipping, email: v });
                      if (errors.email)
                        setErrors((x) => ({ ...x, email: undefined }));
                    }}
                  />
                  <Field
                    label={t("phone")}
                    type="tel"
                    value={shipping.phone}
                    error={errors.phone}
                    onChange={(v) => {
                      setShipping({ ...shipping, phone: v });
                      if (errors.phone)
                        setErrors((x) => ({ ...x, phone: undefined }));
                    }}
                  />
                  <Field
                    label={t("city")}
                    value={shipping.city}
                    onChange={(v) => setShipping({ ...shipping, city: v })}
                  />
                  <div className="sm:col-span-2">
                    <Field
                      label={t("address_line")}
                      value={shipping.addressLine}
                      onChange={(v) =>
                        setShipping({ ...shipping, addressLine: v })
                      }
                    />
                  </div>
                  <div>
                    <label className="label">{t("emirate")}</label>
                    <select
                      value={shipping.emirate}
                      onChange={(e) =>
                        setShipping({ ...shipping, emirate: e.target.value })
                      }
                      className="input"
                    >
                      {EMIRATES.map((em) => (
                        <option key={em.key} value={em.key}>
                          {emirateLabel(em.key, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field
                    label={t("postal_code")}
                    value={shipping.postalCode || ""}
                    onChange={(v) =>
                      setShipping({ ...shipping, postalCode: v })
                    }
                  />
                  <div className="sm:col-span-2">
                    <label className="label">{t("notes")}</label>
                    <textarea
                      rows={3}
                      value={shipping.notes || ""}
                      onChange={(e) =>
                        setShipping({ ...shipping, notes: e.target.value })
                      }
                      className="input resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 2: Review ── */}
            {step === 2 && (
              <div className="rounded-xl bg-white p-6 shadow-sm sm:p-8">
                <h2 className="mb-6 font-display text-2xl font-semibold text-gray-900">
                  {t("step_review")}
                </h2>

                {/* Items */}
                <ul className="divide-y divide-gray-100">
                  {items.map((item) => {
                    const p = allProducts.find((x) => x.slug === item.slug);
                    const photo = offerTokenOf(item.productId) ? item.image : p?.images?.[0];
                    return (
                      <li
                        key={`${item.productId}-${item.variationId ?? ""}`}
                        className={cn("flex gap-4 py-4", item.details ? "items-start" : "items-center")}
                      >
                        {/* Thumbnail */}
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f5f0ea]">
                          {photo ? (
                            <ProductPhoto
                              src={photo}
                              alt={item.name[locale]}
                              sizes="64px"
                            />
                          ) : (
                            <PlaceholderJewel
                              kind={kindFromCategory(p?.categoryId ?? "")}
                              tone={p?.placeholderTone ?? "#c9a96e"}
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {item.name[locale]}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-400">
                            {item.variationLabel?.[locale]} ·{" "}
                            {locale === "ar" ? "الكمية" : "Qty"} {item.qty}
                          </p>
                          {item.details && (
                            <p className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-6 text-gray-500">
                              {item.details}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-gray-900">
                          {formatPrice(item.price * item.qty, locale)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {/* Shipping info */}
                <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">
                  <p className="font-semibold text-gray-800">
                    {shipping.fullName}
                  </p>
                  <p>
                    {shipping.addressLine}, {shipping.city},{" "}
                    {emirateLabel(shipping.emirate, locale)}
                  </p>
                  <p>
                    {shipping.phone} · {shipping.email}
                  </p>
                </div>

                {/* QR Memory Option */}
                <div className="mt-6 rounded-xl border border-[#e5ddd0] bg-[#f5efe6] p-5">
                  <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-700">
                    <QrCode className="h-4 w-4 text-[#b8955a]" />
                    {locale === "ar" ? "خيار ذاكرة QR" : "QR Memory Option"}
                  </div>
                  <div className="space-y-3">
                    <QrRadio
                      name="qr"
                      checked={qrChoice !== "none"}
                      onSelect={() => setQrChoice("per_order")}
                      title={t("qr_yes")}
                      hint={t("qr_yes_hint")}
                    />
                    {/* One piece gets one code either way, so there is nothing to choose. */}
                    {qrChoice !== "none" && pieces > 1 && (
                      <div className="space-y-3 border-s border-[#e5ddd0] ps-5 ms-2.5">
                        <QrRadio
                          name="qr-scope"
                          checked={qrChoice === "per_order"}
                          onSelect={() => setQrChoice("per_order")}
                          title={
                            locale === "ar"
                              ? "رمز QR واحد للطلب كله"
                              : "One QR for the entire order"
                          }
                          hint={
                            locale === "ar"
                              ? "صفحة ذاكرة واحدة لكل المنتجات"
                              : "One memory page for all items"
                          }
                        />
                        <QrRadio
                          name="qr-scope"
                          checked={qrChoice === "per_piece"}
                          onSelect={() => setQrChoice("per_piece")}
                          title={
                            locale === "ar"
                              ? "رمز QR لكل قطعة"
                              : "One QR per item"
                          }
                          hint={
                            locale === "ar"
                              ? "صفحة ذاكرة منفصلة لكل قطعة"
                              : "Separate memory page per piece"
                          }
                        />
                      </div>
                    )}
                    <QrRadio
                      name="qr"
                      checked={qrChoice === "none"}
                      onSelect={() => setQrChoice("none")}
                      title={t("qr_no")}
                      hint={t("qr_no_hint")}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 3: Payment ── */}
            {step === 3 && (
              <div className="rounded-xl bg-white p-6 shadow-sm sm:p-8">
                <h2 className="mb-6 font-display text-2xl font-semibold text-gray-900">
                  {t("step_payment")}
                </h2>
                <div className="space-y-3">
                  <PayOption
                    icon={<CreditCard className="h-5 w-5" />}
                    label={t("pay_card")}
                    active={payment === "card"}
                    onClick={() => setPayment("card")}
                  />
                  <PayOption
                    icon={<Smartphone className="h-5 w-5" />}
                    label={t("pay_apple")}
                    active={payment === "apple_pay"}
                    onClick={() => setPayment("apple_pay")}
                  />
                  <PayOption
                    icon={<Wallet className="h-5 w-5" />}
                    label={t("pay_paypal")}
                    active={payment === "paypal"}
                    onClick={() => setPayment("paypal")}
                  />
                </div>
                <p className="mt-5 rounded-lg bg-[#f5efe6] px-4 py-3 text-xs text-[#8a6840]">
                  ⓘ {t("pay_mock_note")}
                </p>
              </div>
            )}
            {step === 3 && !ratesLoaded &&
              (ratesFailed ? (
                <LoadFailed compact onRetry={refreshRates} />
              ) : (
                <p role="status" className="text-center text-sm text-[var(--color-ink-muted)]">
                  {t("checkout_rates_loading")}
                </p>
              ))}

            {/* Navigation buttons */}
            <div className="grid grid-cols-2 gap-3">
              {step > 1 ? (
                <button
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white py-3.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  <ChevronLeft
                    className={`h-4 w-4 ${dir === "rtl" ? "flip-rtl" : ""}`}
                  />
                  {t("back")}
                </button>
              ) : (
                <Link
                  href="/products"
                  className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white py-3.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  ← {locale === "ar" ? "تابع التسوق" : "Continue shopping"}
                </Link>
              )}
              {step < 3 ? (
                <button
                  onClick={goNext}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#b8955a] py-3.5 text-sm font-semibold text-white transition hover:bg-[#a07840]"
                >
                  {locale === "ar" ? "التالي" : "Continue to"}{" "}
                  {step === 1
                    ? locale === "ar"
                      ? "المراجعة"
                      : "Review"
                    : locale === "ar"
                      ? "الدفع"
                      : "Payment"}
                  <span className="ltr:inline rtl:hidden">›</span>
                </button>
              ) : (
                <button
                  onClick={placeOrder}
                  disabled={placing || !ratesLoaded}
                  className="flex items-center justify-center rounded-xl bg-[#b8955a] py-3.5 text-sm font-semibold text-white transition hover:bg-[#a07840] disabled:opacity-60"
                >
                  {placing
                    ? t("loading")
                    : ratesLoaded
                      ? `${t("pay_now")} — ${formatPrice(total, locale)}`
                      : t("pay_now")}
                </button>
              )}
            </div>
          </motion.div>

          {/* ── Order Summary ── */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-base font-semibold text-gray-900">
                {t("order_summary")}
              </h3>
              <ul className="space-y-3">
                {items.map((item) => (
                  <li
                    key={`${item.productId}-${item.variationId ?? ""}`}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    {/* `truncate` adds its own ellipsis only when the text
                        actually overflows. The literal "…" was unconditional,
                        so short names rendered as "Yara Baby Ring…" (M15). */}
                    <span className="truncate max-w-[160px] text-gray-500">
                      {item.name[locale]}
                    </span>
                    <span className="shrink-0 font-medium text-gray-800">
                      {formatPrice(item.price * item.qty, locale)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="my-4 h-px bg-gray-100" />
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between">
                  <span className="text-gray-400">{t("cart_subtotal")}</span>
                  <span className="text-gray-700">
                    {formatPrice(sub, locale)}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span className="text-gray-400">{t("cart_shipping")}</span>
                  {ship === null ? (
                    <Skeleton className="h-4 w-14" />
                  ) : (
                    <span className="text-gray-700">
                      {ship === 0
                        ? locale === "ar"
                          ? "مجاني"
                          : "Free"
                        : formatPrice(ship, locale)}
                    </span>
                  )}
                </li>
              </ul>
              <div className="my-4 h-px bg-gray-100" />
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-gray-900">
                  {t("cart_total")}
                </span>
                {ship === null ? (
                  <Skeleton className="h-6 w-20" />
                ) : (
                  <span className="font-display text-xl font-bold text-gray-900">
                    {formatPrice(total, locale)}
                  </span>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function QrRadio({
  name,
  checked,
  onSelect,
  title,
  hint,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="radio"
        name={name}
        className="peer sr-only"
        checked={checked}
        onChange={onSelect}
      />
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-[#b8955a]/40",
          checked ? "border-[#b8955a]" : "border-gray-300",
        )}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-[#b8955a]" />}
      </span>
      <div>
        <p className="text-sm font-medium text-gray-800">{title}</p>
        <p className="text-xs text-gray-400">{hint}</p>
      </div>
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  error?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className={cn("input", error && "border-red-400 focus:border-red-400")}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

function PayOption({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-4 rounded-md border p-4 text-start transition",
        active
          ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
          : "border-[var(--color-border)] bg-white hover:border-[var(--color-primary)]",
      )}
    >
      <span
        className={cn(
          "grid h-10 w-10 place-items-center rounded-md",
          active
            ? "bg-[var(--color-primary)] text-white"
            : "bg-[var(--color-bg-secondary)] text-[var(--color-ink)]",
        )}
      >
        {icon}
      </span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      <span
        className={cn(
          "h-5 w-5 rounded-full border-2",
          active
            ? "border-[var(--color-primary)] bg-[var(--color-primary)]"
            : "border-[var(--color-border-strong)]",
        )}
      />
    </button>
  );
}
